import { Injectable } from '@nestjs/common';
import { UserEntity } from '../entities/user.entity';
import { RMQService } from 'nestjs-rmq';
import { PurchaseState } from '@finalfinal/interfaces';
import { BuyCourseSagaState } from './buy-course.state';
import {
  BuyCourseSagaStateCancelled,
  BuyCourseSagaStateFinished,
  BuyCourseSagaStateProcess,
  BuyCourseSagaStateStarted,
} from './buy-course.steps';

@Injectable()
export class BuyCourseSaga {
  private state: BuyCourseSagaState;
  constructor(
    public user: UserEntity,
    public courseId: string,
    public rmqService: RMQService
  ) {}

  setState(state: PurchaseState, courseId: string) {
    switch (state) {
      case PurchaseState.Started:
        this.state = new BuyCourseSagaStateStarted();
        break;
      case PurchaseState.WaitingForPayment:
        this.state = new BuyCourseSagaStateProcess();
        break;
      case PurchaseState.Purchased:
        this.state = new BuyCourseSagaStateFinished();
        break;
      case PurchaseState.Cancelled:
        this.state = new BuyCourseSagaStateCancelled();
        break;
    }

    this.state.setContext(this);
    this.user.setCourseStatus(courseId, state);
  }

  getState() {
    return this.state;
  }
}
