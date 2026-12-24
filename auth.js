import { db } from './client.js';

const pageUrl = (file) => new URL(file, location.href.split(/[?#]/)[0]).href;

async function run(promise) {
  const { data, error } = await promise;
  if (error) throw error;
  return data;
}

export const signUp = (email, password, fullName) => run(db.auth.signUp({
  email, password,
  options: { data: { full_name: fullName }, emailRedirectTo: pageUrl('auth.html') },
}));
export const signIn = (email, password) => run(db.auth.signInWithPassword({ email, password }));
export const signOut = () => run(db.auth.signOut({ scope: 'local' }));
export const resendVerification = (email) => run(db.auth.resend({
  type: 'signup', email, options: { emailRedirectTo: pageUrl('auth.html') },
}));
export const sendReset = (email) => run(db.auth.resetPasswordForEmail(email, {
  redirectTo: pageUrl('auth.html') + '?mode=reset',
}));
export const setPassword = (password) => run(db.auth.updateUser({ password }));
export const getSession = async () => (await run(db.auth.getSession())).session;
export const onSignedOut = (fn) => db.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_OUT') fn();
});
