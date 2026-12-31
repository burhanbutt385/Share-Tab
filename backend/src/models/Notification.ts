import type { NotificationType } from "./enums.js";

export class Notification {
  public id: string;
  public userId: string;
  public type: NotificationType;
  public message: string;
  public read: boolean;
  public createdAt: string;

  constructor(params: {
    id: string;
    userId: string;
    type: NotificationType;
    message: string;
    read: boolean;
    createdAt: string;
  }) {
    this.id = params.id;
    this.userId = params.userId;
    this.type = params.type;
    this.message = params.message;
    this.read = params.read;
    this.createdAt = params.createdAt;
  }
}
