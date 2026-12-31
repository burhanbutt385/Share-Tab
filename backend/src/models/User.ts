export class User {
  public id: string;
  public name: string;
  public email: string;
  public passwordHash: string;
  public createdAt: string;

  constructor(params: {
    id: string;
    name: string;
    email: string;
    passwordHash: string;
    createdAt: string;
  }) {
    this.id = params.id;
    this.name = params.name;
    this.email = params.email;
    this.passwordHash = params.passwordHash;
    this.createdAt = params.createdAt;
  }
}
