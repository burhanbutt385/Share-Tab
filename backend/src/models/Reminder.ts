export class Reminder {
  public id: string;
  public subscriptionId: string;
  public userId: string;
  public dueDate: string;
  public message: string;
  public acknowledged: boolean;
  public createdAt: string;

  constructor(params: {
    id: string;
    subscriptionId: string;
    userId: string;
    dueDate: string;
    message: string;
    acknowledged: boolean;
    createdAt: string;
  }) {
    this.id = params.id;
    this.subscriptionId = params.subscriptionId;
    this.userId = params.userId;
    this.dueDate = params.dueDate;
    this.message = params.message;
    this.acknowledged = params.acknowledged;
    this.createdAt = params.createdAt;
  }
}
