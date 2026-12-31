import { randomUUID } from "node:crypto";
import { ConflictError, NotFoundError, UnauthorizedError, User } from "../models/index.js";
import type { IUserRepository } from "../repositories/interfaces/index.js";
import type { LoginInput, RegisterInput, UserValidator } from "../validators/index.js";
import type { PasswordTokenHelper } from "./PasswordTokenHelper.js";

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export interface AuthResult {
  token: string;
  user: PublicUser;
}

export class UserService {
  constructor(
    private readonly userRepo: IUserRepository,
    private readonly validator: UserValidator,
    private readonly authHelper: PasswordTokenHelper,
  ) {}

  register(input: RegisterInput): AuthResult {
    const clean = this.validator.validateRegister(input);
    if (this.userRepo.findByEmail(clean.email)) {
      throw new ConflictError("An account with this email already exists");
    }

    const user = new User({
      id: randomUUID(),
      name: clean.name,
      email: clean.email,
      passwordHash: this.authHelper.hashPassword(clean.password),
      createdAt: new Date().toISOString(),
    });
    const saved = this.userRepo.save(user);
    return {
      token: this.authHelper.signToken(saved.id),
      user: this.toPublic(saved),
    };
  }

  login(input: LoginInput): AuthResult {
    const clean = this.validator.validateLogin(input);
    const user = this.userRepo.findByEmail(clean.email);
    if (!user || !this.authHelper.verifyPassword(clean.password, user.passwordHash)) {
      throw new UnauthorizedError("Invalid email or password");
    }
    return {
      token: this.authHelper.signToken(user.id),
      user: this.toPublic(user),
    };
  }

  authenticateToken(token: string): PublicUser {
    const userId = this.authHelper.verifyToken(token);
    const user = this.userRepo.findById(userId);
    if (!user) throw new UnauthorizedError("User no longer exists");
    return this.toPublic(user);
  }

  getById(id: string): PublicUser {
    const user = this.userRepo.findById(id);
    if (!user) throw new NotFoundError("User not found");
    return this.toPublic(user);
  }

  listAll(): PublicUser[] {
    return this.userRepo.findAll().map((u) => this.toPublic(u));
  }

  private toPublic(user: User): PublicUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    };
  }
}
