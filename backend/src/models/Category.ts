export class Category {
  public id: string;
  public name: string;
  public icon: string;
  public userId: string | null;

  constructor(params: {
    id: string;
    name: string;
    icon: string;
    userId: string | null;
  }) {
    this.id = params.id;
    this.name = params.name;
    this.icon = params.icon;
    this.userId = params.userId;
  }
}
