import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum LEVEL {
  ADMIN = 1,
  USER = 0,
}

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn()
  id?: number;

  @Column()
  username: string;

  @Column()
  password: string;

  @Column({ name: 'expired_at' })
  expiredAt: Date;

  @Column({ name: 'link_limit', default: null })
  linkLimit?: number;

  @Column({ default: LEVEL.USER })
  level?: LEVEL;

  @CreateDateColumn({
    type: 'datetime',
    name: 'created_at',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;
}
