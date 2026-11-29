/**
 * Cấu hình Firebase của app BaoBao — lấy từ Firebase Console
 * (project baobao-b23ad, Project settings → Your apps → BaoBao Web).
 * Đây là khoá công khai phía client, an toàn để nhúng trong mã
 * nguồn; dữ liệu được bảo vệ bằng Firestore Security Rules theo
 * uid của từng người dùng.
 */
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB4NaZJcWGGJuLAa5AizJieIzZ4E7wZqic',
  authDomain: 'baobao-b23ad.firebaseapp.com',
  projectId: 'baobao-b23ad',
  storageBucket: 'baobao-b23ad.firebasestorage.app',
  messagingSenderId: '842379195464',
  appId: '1:842379195464:web:8e7ab82e3a88e56e1c947d',
};

export function isFirebaseConfigured(): boolean {
  return FIREBASE_CONFIG.apiKey !== 'CHUA-DIEN' && FIREBASE_CONFIG.projectId !== 'CHUA-DIEN';
}
