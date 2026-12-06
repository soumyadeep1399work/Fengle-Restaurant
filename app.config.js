// Extends app.json (Expo passes it in as `config`). Normal builds come out exactly as app.json says.
//
// APP_ENV=staging builds the test app: its own app id and name, so it installs next to the live app
// instead of replacing it. Pair it with EXPO_PUBLIC_API_URL pointing at the staging server, e.g.
//   APP_ENV=staging EXPO_PUBLIC_API_URL=https://staging-api.fengle.in/api/v1 <build>
// (a variable set in the shell wins over the one in .env)
// The Firebase file (google-services.json) must list the staging app id (add the Android app in the Firebase
// console and re-download the file), or the build or push notifications will fail.
module.exports = ({ config }) => {
  const staging = process.env.APP_ENV === 'staging';
  if (!staging) return config;
  return {
    ...config,
    name: 'Fengle Business Staging',
    android: {
      ...config.android,
      package: `${config.android.package}.staging`,
    },
  };
};
