import type { PrivacyText } from './privacy.es';

/** Privacy policy text (en). Shown at /privacidad. Keep it in sync with privacy.es.ts. */
export const privacyEn: PrivacyText = {
  updated: '2026-11-23',
  intro:
    'Ducado is an open-source app for tracking personal expenses. It is designed so that nobody, not even the person who builds it, can see your data.',
  sections: [
    {
      title: 'What data the app uses',
      body: [
        'The expenses, recurring expenses, budgets, categories, income and investments you enter.',
        'A temporary Google access token (valid for one hour) to read and write your spreadsheet, plus your Google account ID and email so data is never mixed up if you switch accounts on the same device.',
      ],
    },
    {
      title: 'Where it is stored',
      body: [
        'In a spreadsheet called “Finanzas App” in your own Google Drive.',
        'On your device (the browser’s IndexedDB), as a local copy so the app works offline and opens instantly.',
        'Your expenses and your spreadsheet never go through a server or database of the app: your browser talks directly to Google. The code is public, so you can check this yourself.',
        'So it does not have to ask you every hour, a small service of the app (on Cloudflare Workers) keeps, encrypted, the renewal permission Google grants when you sign in, together with your account ID, and uses it only to obtain new one-hour access tokens. If you remove the app’s access from your Google account, that permission stops working.',
      ],
    },
    {
      title: 'What Google permissions it requests',
      body: [
        'Only the “drive.file” permission: the app can only see and modify the files it created itself. It cannot read the rest of your Drive, your email or any other data.',
        'Also “openid”, which only identifies your Google account, so the renewal service knows which account each permission belongs to.',
      ],
    },
    {
      title: 'Analytics and third parties',
      body: [
        'There is no analytics, tracking cookies, advertising or third-party service beyond Google (sign-in and Google Sheets), GitHub Pages, which serves the app’s files, and Cloudflare, which runs the permission-renewal service.',
        'Data obtained through Google APIs is used only to provide the app’s functionality, in accordance with the Google API Services User Data Policy, including the Limited Use requirements.',
      ],
    },
    {
      title: 'How to delete your data or revoke access',
      body: [
        'From Settings you can delete the data stored on your device and sign out.',
        'To delete your data from the cloud, delete the “Finanzas App” spreadsheet from your Google Drive.',
        'To revoke the app’s access to your account, go to myaccount.google.com/permissions (Security → Third-party apps with account access), find Ducado and click “Remove access”.',
      ],
    },
    {
      title: 'Demo mode',
      body: [
        'Demo mode uses made-up data stored only in your browser and never connects to Google.',
      ],
    },
    {
      title: 'Contact',
      body: ['For any questions, open an issue in the project’s GitHub repository.'],
    },
  ],
};
