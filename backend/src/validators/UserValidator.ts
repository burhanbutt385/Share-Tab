import { ValidationError } from "../models/index.js";
import { assertNonEmpty, assertValidEmail } from "./ValidationHelpers.js";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export class UserValidator {
  validateRegister(input: RegisterInput): { name: string; email: string; password: string } {
    const name = assertNonEmpty(input.name, "name");
    const email = assertValidEmail(input.email);
    if (typeof input.password !== "string" || input.password.length < 6) {
      throw new ValidationError("password must be at least 6 characters");
    }
    return { name, email, password: input.password };
  }

  validateLogin(input: LoginInput): { email: string; password: string } {
    const email = assertValidEmail(input.email);
    const password = assertNonEmpty(input.password, "password");
    return { email, password };
  }
}
