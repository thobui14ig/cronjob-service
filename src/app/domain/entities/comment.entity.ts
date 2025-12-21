import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('comments')
export class CommentEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'post_id', type: 'varchar', length: 255 })
  postId: string;

  @Column({ name: 'user_uid', type: 'varchar', length: 255, nullable: true })
  userUid: string;

  @Column({ name: 'username', type: 'varchar', length: 255, nullable: true })
  username: string;

  @Column({ name: 'message', type: 'text', nullable: true })
  message: string;

  @Column({ name: 'created_at' })
  timeCreated: Date;

  @Column({
    name: 'phone_number',
  })
  phoneNumber: string;

  @Column({ name: 'cmt_id', type: 'varchar', length: 255 })
  cmtId: string;

  @Column({ name: 'link_id', type: 'int' })
  linkId: number;
}
