
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const firebaseConfig = {
    apiKey: "AIzaSyAzqNEqvukGtTCLm6uRncUc0A8m1zfwQCs",
    authDomain: "mi-asistente-asegurado.firebaseapp.com",
    projectId: "mi-asistente-asegurado",
    storageBucket: "mi-asistente-asegurado.firebasestorage.app",
    messagingSenderId: "203508959283",
    appId: "1:203508959283:web:9695cffab400208a343b46"
};

const app = initializeApp(firebaseConfig);

const db = getFirestore(app);
const auth = getAuth(app);

export { app, db, auth };

console.log("MI ASISTENTE ASEGURADO - Firebase inicializado");
