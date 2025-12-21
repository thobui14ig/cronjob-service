export interface ICommentResponse {
  commentId: string;
  userNameComment: string;
  commentMessage: string;
  phoneNumber: string;
  userIdComment: string;
  commentCreatedAt: string;
}

export interface IGetCmtPublicResponse {
  hasData: boolean;
  data?: ICommentResponse;
}
