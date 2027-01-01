# Break My Agent · Local accounts

Install over the Step 7 shipment policy version. Keep the existing gateway, shop, demo.js, package.json, data and .env. No new npm dependencies are needed.

1. Stop the running server with Ctrl+C. Commit or back up your current files.
2. Copy server.js, dashboard.html, access.js and login.html into the project root next to demo.js.
3. Run `node server.js` from the project root. Open http://localhost:3000 in a browser and hard refresh if needed.
4. Enter the setup code printed in the terminal and create the first administrator. Keep the code private. Restarting before setup creates a new code. Usernames are case-insensitive, 3–40 characters. Use a unique password of 15–128 characters.
5. Choose Manage users to create individual accounts. Edit lets an administrator change a role, reset another user's password or disable access. You cannot edit yourself. Maintain a second administrator for recovery. No email recovery is included.
6. Test the other roles in a separate private browser window. Sign out when finished.

## Access

- Viewer can read the simulated shop state, audit records including email text and review notes, shipment policy and activity exports.
- Reviewer also runs the shared sandbox, including reset, and can flag, approve or reject shipments.
- Administrator also controls policies and manages accounts.

## Local boundaries

The site runs only on localhost or 127.0.0.1, port 3000. Use one hostname consistently. This is a shared simulation, not a production or multi-tenant deployment. The CLI and local files are outside web authorization. Only give trusted people access to this Windows profile. All checkouts under the same OS account share the same local user file at `~/.break-my-agent/accounts.json`. Keep this file private and out of Git. Passwords are stored as individually salted scrypt hashes. Sessions are kept in process memory and expire after 30 minutes idle or 8 hours total. Restarting signs everyone out.

Remote deployment requires separate HTTPS configuration, managed identity/session storage and durable shared state. The server refuses to start in Catalyst AppSail mode.
