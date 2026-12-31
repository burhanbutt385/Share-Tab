import { randomUUID } from "node:crypto";
import { ConflictError, NotFoundError, UnauthorizedError, User } from "../models/index.js";
import type { IUserRepository } from "../repositories/interfaces/index.js";
import { assertValidEmail, type LoginInput, type RegisterInput, type UserValidator } from "../validators/index.js";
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

  async register(input: RegisterInput): Promise<AuthResult> {
    const clean = this.validator.validateRegister(input);
    if (await this.userRepo.findByEmail(clean.email)) {
      throw new ConflictError("An account with this email already exists");
    }

    const passwordHash = await this.authHelper.hashPassword(clean.password);
    const user = new User({
      id: randomUUID(),
      name: clean.name,
      email: clean.email,
      passwordHash,
      createdAt: new Date().toISOString(),
    });
    const saved = await this.userRepo.save(user);
    return {
      token: this.authHelper.signToken(saved.id),
      user: this.toPublic(saved),
    };
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const clean = this.validator.validateLogin(input);
    const user = await this.userRepo.findByEmail(clean.email);
    const valid = user ? await this.authHelper.verifyPassword(clean.password, user.passwordHash) : false;
    if (!user || !valid) {
      throw new UnauthorizedError("Invalid email or password");
    }
    return {
      token: this.authHelper.signToken(user.id),
      user: this.toPublic(user),
    };
  }

  async authenticateToken(token: string): Promise<PublicUser> {
    const userId = this.authHelper.verifyToken(token);
    const user = await this.userRepo.findById(userId);
    if (!user) throw new UnauthorizedError("User no longer exists");
    return this.toPublic(user);
  }

  async getById(id: string): Promise<PublicUser> {
    const user = await this.userRepo.findById(id);
    if (!user) throw new NotFoundError("User not found");
    return this.toPublic(user);
  }

  async lookupByEmail(email: string): Promise<PublicUser> {
    const normalized = assertValidEmail(email);
    const user = await this.userRepo.findByEmail(normalized);
    if (!user) throw new NotFoundError("No user found with that email");
    return this.toPublic(user);
  }

  async getPublicByIds(ids: string[]): Promise<PublicUser[]> {
    const result: PublicUser[] = [];
    for (const id of new Set(ids)) {
      const found = await this.userRepo.findById(id);
      if (found) result.push(this.toPublic(found));
    }
    return result;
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
