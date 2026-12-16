# ITU Learn — Learning Management System

A student-developed LMS project for CS150 Lab 14. This is not an official ITU service.

## Technologies
- HTML, CSS and JavaScript modules
- Firebase Authentication (Email/Password)
- Cloud Firestore
- Git and GitHub
- GitHub Pages

## Project files
- `index.html` — page structure and dialogs
- `style.css` — responsive visual design
- `script.js` — authentication, navigation and LMS functionality
- `firebase.js` — Firebase web SDK setup
- `firestore.rules` — database access rules

## Firebase setup
1. Create a Firebase project at https://console.firebase.google.com.
2. Add a Web App to the project and copy its Firebase configuration.
3. Replace the placeholder values in `firebase.js`.
4. In Authentication → Sign-in method, enable Email/Password.
5. Create a Cloud Firestore database.
6. Open Firestore → Rules, paste the contents of `firestore.rules`, and publish.
7. In Firebase Authentication → Settings → Authorized domains, ensure `localhost` and your GitHub Pages domain are listed.

The web app configuration is intended to identify the Firebase project. Do not put service-account private keys or admin credentials in this repository. Security is enforced by Firestore rules.

## Run locally
Use VS Code Live Server and open `index.html`. Because the project uses JavaScript modules, do not run it by opening the HTML file as `file://`.

## Data model
- `users/{uid}` — profile information
- `courses/{courseId}` — shared courses, with `ownerUid`
- `assignments/{assignmentId}` — shared assignments, with `ownerUid`
- `users/{uid}/completedAssignments/{assignmentId}` — private completion record for each student

All signed-in users can read shared course and assignment information. Only the creator can edit/delete their course or assignment. Each user can update only their own completion records.

## GitHub Pages
1. Push the project to GitHub.
2. Repository → Settings → Pages.
3. Under Build and deployment, choose Deploy from a branch.
4. Select `main` and `/ (root)`, then Save.
5. Add the published domain to Firebase Authentication authorized domains.
6. Test registration, login, course and assignment operations on the published site.

## Important
Use sample accounts and sample academic information only. Do not enter real student records or other people's personal information. This is a student project, not an official ITU system.
