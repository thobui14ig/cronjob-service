import { Injectable } from '@nestjs/common';
import puppeteer from 'puppeteer';

@Injectable()
export class GetNewVideoTiktokUseCase {
  constructor() {
    this.execute();
  }

  async execute() {
    const browser = await puppeteer.launch({
      headless: true, // để nhìn cho rõ
      // defaultViewport: null,
      // args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    const page = await browser.newPage();

    // Lắng nghe response
    page.on('response', async (response) => {
      const url = response.url();

      if (url.includes('/api/post/item_list')) {
        try {
          const status = response.status();
          // const headers = response.headers()

          // TikTok đôi khi trả body rỗng → phải try/catch
          const text = await response.text();

          if (!text) {
            console.log('⚠️ Body rỗng');
            return;
          }

          const json = JSON.parse(text);
          const list = json.itemList
          const newVideos = list.map((item) => {
            return item.desc
          })
          console.log('✅ DATA:', newVideos);
        } catch (err) {
          console.log('❌ Parse lỗi:', err.message);
        }
      }
    });

    await page.goto(
      'https://www.tiktok.com/api/post/item_list/?WebIdLastTime=1767156897&aid=1988&app_language=en&app_name=tiktok_web&browser_language=en-US&browser_name=Mozilla&browser_online=true&browser_platform=MacIntel&browser_version=5.0%20%28Macintosh%3B%20Intel%20Mac%20OS%20X%2010_15_7%29%20AppleWebKit%2F537.36%20%28KHTML%2C%20like%20Gecko%29%20Chrome%2F144.0.0.0%20Safari%2F537.36&channel=tiktok_web&cookie_enabled=true&count=35&coverFormat=2&cursor=0&data_collection_enabled=true&device_id=7589881058252310034&device_platform=web_pc&focus_state=true&history_len=11&is_fullscreen=true&is_page_visible=true&language=en&odinId=7598413665221608468&os=mac&priority_region=&referer=https%3A%2F%2Fwww.tiktok.com%2F%40tuanhuyenvlog&region=VN&root_referer=https%3A%2F%2Fwww.tiktok.com%2F&screen_height=900&screen_width=1440&secUid=MS4wLjABAAAATjR2PtKDyf3FlStPBsAoROoYTZMyHNIyERYZUJ1nO-V_EdTZlzDDTz9btuGgOmGr&tz_name=Asia%2FSaigon&user_is_login=false&video_encoding=mp4&webcast_language=en&msToken=rFMjw2S1h9Y4rCnE2KkjNjAXPOx_akxWnLqi4xVcpDSkb2YXtiAx8jjOU6tLBuAVCOlitI2IHe1iNLm_Gpbw6D3SBEV6DH-e7ZBErbyQ1VTLCiCxcbUjrRhi303StFaMJv5WN3R-cWeiQwQS-Key0fWA&X-Bogus=DFSzsIVOHSiANCc4CuhJdxhGbwr7&X-Gnarly=MCZu/PPEOy37PIu4kvsqk7/dHEMkCjMNxpXZZAK6zvwn/YBTIckyoIPQAqpJH4hsxKNbu6UoWOTWkaTOBhPQx0DnQbs7EMJHOS-fALMq8tbYtABiibQFMZ52MZ-wKrshtk2nG1P52cXPj2vFODLYcPPxH1H25Q3CvmJj4518FGGwX4SfTGYaPU4M-2gX5hCl8vnRzt-ygXidZt9LP7z2MDyG6Dp8a7lsbtW27SotqxjNWwW39NeX-cC-0O3KJlnj6NT5sfGIt23XQu1CHS-mJwTFC9rVZ1HSnJrDA0jFVP9wmOxvXeMJ5esttTY1YcZfqQI=',
      {
        waitUntil: 'networkidle2',
      },
    );

    // Scroll để trigger API load thêm video
    await page.evaluate(async () => {
      for (let i = 0; i < 5; i++) {
        window.scrollBy(0, window.innerHeight);
        await new Promise((r) => setTimeout(r, 2000));
      }
    });
  }
}
