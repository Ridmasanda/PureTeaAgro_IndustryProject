# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Configure and start the backend from the `backend` directory. Copy `.env.example` to `.env`, set a valid `MONGODB_URI` and a long random `JWT_SECRET`, then run:

   ```bash
   npm install
   npm run dev
   ```

   The backend must be running and connected to MongoDB before it can accept API requests.

3. Configure the mobile app's API address. The backend `.env` does not configure the mobile app. Copy `mobile/.env.example` to `mobile/.env` and set `EXPO_PUBLIC_API_URL` to the backend URL ending in `/api`.

   - Android emulator: `http://10.0.2.2:5000/api`
   - Physical device: `http://<backend-computer-LAN-IP>:5000/api`. Keep both devices on the same network and allow inbound connections to port `5000` in the computer's firewall.
   - iOS simulator or web: `http://localhost:5000/api`

   During local Expo development, the app can use the Expo host address automatically when `EXPO_PUBLIC_API_URL` is not set. A configured URL always takes precedence.

4. Start the app

   ```bash
   npx expo run:android
   npx expo start --dev-client
   ```

   After changing `mobile/.env`, restart Expo so the updated public variable is included in the app bundle. The first command installs a development build on Android. The second command starts Metro for that dev build, so the app opens directly instead of through Expo Go.

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

### Other setup steps

- To set up ESLint for linting, run `npx expo lint`, or follow our guide on ["Using ESLint and Prettier"](https://docs.expo.dev/guides/using-eslint/)
- If you'd like to set up unit testing, follow our guide on ["Unit Testing with Jest"](https://docs.expo.dev/develop/unit-testing/)
- Learn more about the TypeScript setup in this template in our guide on ["Using TypeScript"](https://docs.expo.dev/guides/typescript/)

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
