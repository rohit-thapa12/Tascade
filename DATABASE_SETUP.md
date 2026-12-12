# Database setup

Tascade needs a MongoDB server. Use one on your computer or a free one on MongoDB Atlas. You do not need to create a database or collections: they appear when the app first starts.

## Option 1: MongoDB on your computer

1. Install [MongoDB Community Server](https://www.mongodb.com/try/download/community). On Windows, keep **Install MongoD as a Service** selected so it starts with the computer.
2. Check that it is running.

   Windows (PowerShell):

   ```
   Test-NetConnection 127.0.0.1 -Port 27017
   ```

   macOS or Linux:

   ```
   nc -zv 127.0.0.1 27017
   ```

3. Keep this line in `.env`:

   ```
   MONGODB_URI=mongodb://127.0.0.1:27017/tascade_app
   ```

If you have Docker, this replaces steps 1 and 2:

```
docker run -d --name tascade-mongo -p 127.0.0.1:27017:27017 -v tascade-data:/data/db mongo:8
```

## Option 2: MongoDB Atlas

1. Create an account at [mongodb.com/atlas](https://www.mongodb.com/atlas) and create a free cluster.
2. Under **Database Access**, add a database user with a password and the **Read and write to any database** role.
3. Under **Network Access**, add your current IP address.
4. On the cluster, choose **Connect**, then **Drivers**, and copy the connection string.
5. Put it in `.env` with your user name and password, and add `tascade_app` before the `?`:

   ```
   MONGODB_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/tascade_app?retryWrites=true&w=majority
   ```

If the password contains characters such as `@`, `:`, `/` or `#`, encode it first:

```
node -p "encodeURIComponent('your password')"
```

## Environment variables

Copy `.env.example` to `.env`. Git ignores `.env`, so your secrets stay on your computer.

| Variable | Required | Meaning |
| --- | --- | --- |
| `MONGODB_URI` | yes | Connection string, including the database name |
| `SESSION_SECRET` | yes | Random text of at least 32 characters that signs the login cookie. Changing it logs everyone out |
| `PORT` | no | Web address port, 4100 by default |
| `NODE_ENV` | no | `production` turns on Secure cookies, which need HTTPS |
| `TRUST_PROXY` | no | Number of reverse proxies in front of the app, 0 by default. Most hosting services need 1 |
| `TEST_MONGODB_URI` | no | Server for `npm test`, `mongodb://127.0.0.1:27017` by default |

## What is stored

| Collection | Contents |
| --- | --- |
| `users` | Name, email, password hash and theme |
| `projects` | Name, color and owner |
| `tasks` | Tasks with their checklists, and the owner |
| `sessions` | Logged-in sessions, removed automatically when they expire |

To look at the data, open the same connection string in [MongoDB Compass](https://www.mongodb.com/products/tools/compass).

## Troubleshooting

| Problem | Solution |
| --- | --- |
| `MONGODB_URI is missing` | Create `.env` in the same folder as `package.json` |
| `SESSION_SECRET must be at least 32 characters` | Generate one with the command in `.env.example` |
| `connect ECONNREFUSED 127.0.0.1:27017` | MongoDB is not running. On Windows, open **Services** and start **MongoDB Server** |
| `connect ECONNREFUSED ::1:27017` | Use `127.0.0.1` instead of `localhost` in `MONGODB_URI` |
| `bad auth` or `Authentication failed` | Check the database user's name and password, and encode special characters. This is not your Atlas website login |
| Atlas times out or reports `Could not connect to any servers` | Add your current IP address under **Network Access**. It can change when you switch networks |
| `querySrv ENOTFOUND` or `ECONNREFUSED` | Check the cluster name. Some networks block this DNS lookup, so try another network |
| `listen EADDRINUSE` | Another program uses the port. Change `PORT` in `.env` |
| Login seems to work, but you are logged out at once | `NODE_ENV=production` is set without HTTPS, or `TRUST_PROXY` is 0 behind a proxy |
