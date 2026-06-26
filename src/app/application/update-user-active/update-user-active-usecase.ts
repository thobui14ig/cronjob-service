import { UserRepository } from '@infrastructure/repositories/user-repository/user-repository';
import { Injectable } from '@nestjs/common';
import * as dayjs from 'dayjs';
import * as utc from 'dayjs/plugin/utc';

dayjs.extend(utc);

@Injectable()
export class UpdateUserActiveUseCase {
  isRunning = false;
  constructor(private userRepository: UserRepository) {}

  async execute(): Promise<void> {
    const users = await this.userRepository.getAllUser();
    const now = dayjs().utc();

    for (const user of users) {
      const { id, expiredAt } = user;

      if (expiredAt && now.isAfter(dayjs.utc(expiredAt))) {
        await this.userRepository.save({
          id,
          isActive: false,
          planId: null,
          totalLink: 0,
        });
      }
    }
  }
}
