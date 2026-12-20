# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Configure the backend URL (optional)

   ```bash
   copy .env.example .env
   ```

   The app automatically uses the current Expo development-server host for the
   local API, so changing Wi-Fi networks does not require updating an IP
   address. Leave `EXPO_PUBLIC_API_URL` unset for local development. Set it
   only when you need to use a fixed or deployed API URL.

3. Start the app

   ```bash
   npx expo run:android
   npx expo start --dev-client --lan
   ```

   The first command installs a development build on Android. The second
   starts Metro in LAN mode so a physical phone can access the backend on the
   same network. Some university Wi-Fi networks isolate connected devices; if
   so, use a network that permits device-to-device connections or a deployed
   API URL. After changing `mobile/.env`, restart Expo so the updated public
   variable is included in the app bundle.

## Start the backend

From the repository root, install the backend dependencies and configure its
environment:

```bash
cd backend
npm install
copy .env.example .env
npm start
```

Set `DATABASE_URL` to a PostgreSQL/Supabase connection string and configure
`JWT_SECRET` in `backend/.env` before starting the server. The backend creates
the tables from its schema on startup. The API health check is available at
`http://localhost:5000/api/health` on the computer running the backend.

Farmer agrochemical records are saved with `POST /api/agrochemical-applications`.
The authenticated request includes the land ID, selected sector IDs, product,
quantity, application date (`YYYY-MM-DD`), time of day, and reason. Use
`GET /api/agrochemical-applications/mine` for the farmer's history, or pass a
`sectorId` query parameter to load records for one sector.

Harvest eligibility is calculated by `GET /api/harvest-eligibility/mine` from
all recorded chemicals on each sector, the PHI/minimum-gap values saved for
those chemicals, and the sector's `Ready for Plucking`, `Fallow`, or `Pruned`
status. Administrators can list the catalog with
`GET /api/approved-agrochemicals`, add approved products with
`POST /api/approved-agrochemicals`, and configure an existing product with
`PATCH /api/approved-agrochemicals/:chemicalId`. The patch body contains
`activeIngredient`, `phiDays`, `minimumGapDays`, an optional descriptive
`minimumGapLabel`, and optional `isActive`. Farmers see active products even
when their PHI or minimum gap is not configured; incomplete products are shown
but cannot be selected until an administrator configures both numeric values.

Administrators, tea inspectors, and field officers can update sector status
with `PATCH /api/tea-land-sectors/:sectorId/status` and a JSON body containing
`status` (`Ready for Plucking`, `Fallow`, or `Pruned`).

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
