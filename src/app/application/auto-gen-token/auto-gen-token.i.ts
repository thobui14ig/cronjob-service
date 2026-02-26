export interface ApiResponse {
  success: boolean;
  data: DataPayload;
  error: string | null;
  error_user_msg: string | null;
}

export interface DataPayload {
  success: boolean;
  original_token: OriginalToken;
  cookies: Cookies;
}

export interface OriginalToken {
  token_prefix: string;
  access_token: string;
}

export interface Cookies {
  dict: CookieDict;
  string: string;
}

export interface CookieDict {
  c_user: string;
  xs: string;
  fr: string;
  datr: string;
}