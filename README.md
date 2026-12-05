# University Carpool 🚗

A university carpooling mobile app built with **React Native (Expo)** and **Supabase**.
Drivers offer rides to and from campus, and riders search for rides, request seats, chat and rate each other.

## Features

| Feature | Folder | What it does |
|---|---|---|
| Login & Sign up | `src/features/auth` | Sign up, log in, forgot password (email code), role picker (driver / rider) |
| Driver | `src/features/driver` | Create, edit and cancel rides, manage seat requests, my rides |
| Rider | `src/features/rider` | Search rides, ride details with map, request a seat, my requests, notifications |
| Ride Experience | `src/features/rideExperience` | Upcoming ride, chat, notifications, ride completion |
| Profile | `src/features/profile` | Edit profile, change password, ratings & reviews, ride history, settings |

## Tech stack

- Expo SDK 58 / React Native 0.88 / TypeScript
- React Navigation (`src/navigation/AppNavigator.tsx`)
- NativeWind (Tailwind CSS)
- Supabase (Auth + Postgres database), client in `src/lib/supabase.ts`
- Google Maps through `react-native-maps` and `expo-location`
- Jest + `@swc/jest` for unit tests

## How to run the project

### 1. Requirements

- [Node.js](https://nodejs.org) (LTS version) and npm
- Git
- The **Expo Go** app on your phone, or an Android emulator

### 2. Clone and install

```bash
git clone https://github.com/remasshussam/University-Carpool.git
cd University-Carpool
npm install
```

### 3. Create the `.env` file

Create a file called `.env` in the project root folder (next to `package.json`) with these keys:

```env
EXPO_PUBLIC_SUPABASE_URL=your-supabase-project-url
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
GOOGLE_MAPS_API_KEY=your-google-maps-api-key
```

- `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`: from **Supabase → Project Settings → API**.
  (`EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` also works instead of the anon key.)
- `GOOGLE_MAPS_API_KEY`: used by `app.config.js` for the maps. Without it the app still runs, but maps will not load.

> ⚠️ `.env` is in `.gitignore`. **Never commit it** to GitHub. Ask the team for the values.

### 4. Set up the database (Supabase)

In **Supabase → SQL Editor**, run the files in `supabase/migrations/` **in this order** (oldest first):

1. `20241022_driver_feature.sql`: main tables (profiles, rides, requests, ...)
2. `20261127_rider_cancel_request.sql`
3. `20261127170000_create_reviews.sql`
4. `20261128090000_profile_details.sql`
5. `20261130090000_create_messages.sql`
6. `20261130100000_update_average_rating.sql`
7. `20261130110000_delete_own_account.sql`
8. `20261205_driver_complete_ride.sql`: `driver_complete_ride` function used by the Ride Completion screen

If you use the Supabase CLI instead, you can run `npx supabase db push`.

### 5. Start the app

```bash
npx expo start
```

Then:
- scan the QR code with **Expo Go** (Android) or the Camera app (iOS), or
- press `a` to open the Android emulator, or `w` to open it in the browser.

If something looks broken after pulling new changes, try `npx expo start -c` to clear the cache.

## Running the tests

```bash
npx jest
```

Test files are next to the code they test (`*.test.ts`), for example:
- `src/features/driver/rideValidation.test.ts`
- `src/features/driver/rideForm.test.ts`
- `src/features/rider/rideSearch.test.ts`
- `src/features/profile/passwordValidation.test.ts`
- `src/features/rideExperience/rideExperienceHelpers.test.ts`

## Other useful commands

```bash
npx expo lint        # lint the code
npx tsc --noEmit     # type check
npx expo-doctor      # check for dependency problems
```

## Project structure

```
University-Carpool/
├── App.tsx                  # app entry
├── app.config.js            # adds the Google Maps key from .env
├── src/
│   ├── components/          # shared UI (AppButton, AppInput, RideCard, ...)
│   ├── features/            # one folder per feature (auth, driver, rider, rideExperience, profile)
│   ├── lib/                 # supabase client, formatters, database types
│   └── navigation/          # React Navigation setup
└── supabase/migrations/     # SQL files for the database
```

## Team workflow

```bash
git checkout main
git pull
# make your change and test it
git add -A
git commit -m "short description of the change"
git push
```

Always `git pull` before you start, and never use `git push --force`.

## License

MIT. See [LICENSE](LICENSE).
