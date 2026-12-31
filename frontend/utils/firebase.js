// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider} from "firebase/auth";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "veloce-ai-d607c.firebaseapp.com",
  projectId: "veloce-ai-d607c",
  storageBucket: "veloce-ai-d607c.firebasestorage.app",
  messagingSenderId: "678342820772",
  appId: "1:678342820772:web:c65af7ec3f61c84349b731"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig)
export const auth=getAuth(app)
export const googleProvider=new GoogleAuthProvider()