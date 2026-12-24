export function passwordProblem(password, confirm) {
  if (password.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Include at least one letter and one number.';
  if (password !== confirm) return 'The two passwords do not match.';
  return null;
}

export function imageProblem(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return 'Choose a JPG, PNG or WebP image.';
  if (file.size > 2 * 1024 * 1024) return 'The image must be 2 MB or smaller.';
  return null;
}

export function friendlyError(error) {
  const text = error?.message || '';
  if (/invalid login credentials/i.test(text)) return 'Email or password is incorrect.';
  if (/email not confirmed/i.test(text)) return 'Verify your email first. Check your inbox.';
  if (/rate limit|too many|security purposes/i.test(text)) return 'Too many attempts. Wait a few minutes and try again.';
  if (/not authorized/i.test(text)) return 'This address cannot receive email yet. The administrator needs to finish email setup.';
  if (/failed to fetch|network/i.test(text)) return 'Cannot reach the server. Check your connection. A paused project also causes this.';
  return text || 'Something went wrong. Try again.';
}
