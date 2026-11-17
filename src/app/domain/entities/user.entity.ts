import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { LinkEntity } from './links.entity';

export enum LEVEL {
  ADMIN = 1,
  USER = 0,
  USER_PRIVATE = 4,
}

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn()
  id?: number;

  @Column()
  username: string;

  @Column()
  password: string;

  @Column({ default: LEVEL.USER })
  level?: LEVEL;

  @CreateDateColumn({
    name: 'created_at',
    default: () => 'CURRENT_TIMESTAMP',
  })
  createdAt: Date;

  @Column({ name: 'expired_at' })
  expiredAt: string;

  @Column({ default: false, name: 'is_active' })
  isActive: boolean;

  @Column({ name: 'plan_id' })
  planId: number;

  @Column({ name: 'total_link' })
  totalLink: number;

  @OneToMany(() => LinkEntity, (link) => link.user)
  links: LinkEntity[];
}
