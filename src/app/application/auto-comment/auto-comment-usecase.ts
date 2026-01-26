import { FacebookService } from '@infrastructure/services/facebook-service';
import { IAutoCommentParams } from '@infrastructure/services/facebook-service.i';
import { Injectable } from '@nestjs/common';

@Injectable()
export class AutoCommentUseCase {
  constructor(private readonly facebookService: FacebookService) {}

  execute() {
    const arg: IAutoCommentParams = {
      cookie:
        'datr=p99QaS3UUJvgupGMg5-GDA44; sb=s99Qab9MKEYpU6mACBnWxl25; ps_l=1; ps_n=1; locale=vi_VN; c_user=100051999244276; xs=25%3AHvU5LjncGLQU_Q%3A2%3A1768746002%3A-1%3A-1%3A%3AAczuzztsTJBJ8Nxyl9204ZI8P3whEqgcfp8MfqoS5A; fr=15moAo16dP3ODzIzH.AWdfEvlYqWezmAG_jF7ywee4RYsT7Yom-LvascxnZotwO_pA6bE.BpbOwX..AAA.0.0.BpbOwX.AWcgHrZt_Jb1Xz4NE86j8_AdU84; presence=C%7B%22t3%22%3A%5B%5D%2C%22utc3%22%3A1768746009117%2C%22v%22%3A1%7D; wd=392x848',
      postUrl: 'https://www.facebook.com/share/p/1DnyHk3xDn/',
      content: 'ib',
    };

    return this.facebookService.autoComment(arg);
  }
}
