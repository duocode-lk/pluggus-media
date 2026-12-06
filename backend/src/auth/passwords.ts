import bcrypt from 'bcrypt';

const ROUNDS = 12;

export const hashPassword = (password: string) => bcrypt.hash(password, ROUNDS);

// Compared against when the email is unknown, so a wrong email takes as long as a wrong password.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', ROUNDS);

export const checkPassword = (password: string, hash: string | null | undefined) =>
  bcrypt.compare(password, hash ?? DUMMY_HASH);
