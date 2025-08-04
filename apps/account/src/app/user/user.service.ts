import { Body, Injectable, NotFoundException } from '@nestjs/common';
import { UserRepository } from './repositories/user.repository';
import { UserEntity } from './entities/user.entity';
import { AccountBuyCourse, AccountChangeProfile } from '@finalfinal/contracts';
import { IUser } from '@finalfinal/interfaces';
import { RMQService } from 'nestjs-rmq';
import { BuyCourseSaga } from './sagas/buy-course.saga';
import { UserEventEmmiter } from './user.event-immiter';

@Injectable()
export class UserService {
  constructor(
    private readonly userRepository: UserRepository,
    private readonly rmqService: RMQService,
    private readonly userEventEmmiter: UserEventEmmiter
  ) {}

  public async changeProfile(user: Pick<IUser, 'displayName'>, id: string) {
    const existedUser = await this.userRepository.findUserbyId(id);
    if (!existedUser) {
      throw new NotFoundException('User not found');
    }
    const userEntity = new UserEntity(existedUser);
    userEntity.updateProfile(user.displayName);
    await this.userRepository.updateProfile(userEntity);

    await this.updateUser(userEntity);
    return {};
  }

  public async buyCourse(userId: string, courseId: string) {
    const existedUser = await this.userRepository.findUserbyId(userId);

    if (!existedUser) {
      throw new NotFoundException('User not found');
    }

    const userEntity = new UserEntity(existedUser);

    const saga = new BuyCourseSaga(userEntity, courseId, this.rmqService);

    const { user, paymentLink } = await saga.getState().pay();

    await this.updateUser(user);

    return { paymentLink };
  }

  async checkPayment(userId: string, courseId: string) {
    const existedUser = await this.userRepository.findUserbyId(userId);

    if (!existedUser) {
      throw new NotFoundException('User not found');
    }
    const userEntity = new UserEntity(existedUser);
    const saga = new BuyCourseSaga(userEntity, courseId, this.rmqService);

    const { user, status } = await saga.getState().checkPayment();

    await this.userRepository.updateProfile(user);

    await this.updateUser(user);

    return { status };
  }

  private updateUser(user: UserEntity) {
    return Promise.all([
      this.userEventEmmiter.handle(user),
      this.userRepository.updateProfile(user),
    ]);
  }
}
