# Một mùa an lành

Frontend Giáng sinh với cây thông 3D, xoay 360°, lắc điện thoại để quà rơi và chạm hộp quà để mở lời chúc. Xây dựng bằng TypeScript, Three.js và Vite. Không cần backend.

Website: https://qua-giang-sinh.vercel.app/

Link trong QR: https://qua-giang-sinh.vercel.app/?from=heart

Thiệp đã xuất tại [`cards/`](./cards/README.md): PNG để gửi, PDF A6 để in và QR trái tim riêng. QR đã được kiểm tra giải mã lại trên ảnh gốc, ảnh thu nhỏ và bản PDF đã render.

## Chạy trên máy

```sh
npm install
npm run dev
```

Mở địa chỉ Vite hiển thị, mặc định là http://127.0.0.1:5173.

```sh
npm run build
npm run preview
```

Thư mục `dist` là bản tĩnh, có thể đưa lên dịch vụ hosting HTTPS như Netlify, Vercel hoặc Cloudflare Pages. Lệnh build là `npm run build`, thư mục đầu ra `dist`. Nếu triển khai vào thư mục con, cấu hình `base` của Vite tương ứng trước khi build.

## Sửa lời chúc

Mở `public/messages.json`. Nội dung hiện được viết theo cách xưng hô anh–em, dành tặng người yêu. Mỗi phần tử có các trường nội dung:

```json
{
  "id": "ma-duy-nhat",
  "title": "Một mùa an lành",
  "message": "Chúc bạn một Giáng sinh ấm áp, bình an và luôn được yêu thương.",
  "signature": "Một chút ấm áp, gửi riêng bạn"
}
```

- `id` phải khác nhau giữa các lời chúc. Giữ nguyên `id` khi sửa một lời chúc đã có.
- Thêm hoặc bớt phần tử tùy ý, giữ ít nhất một lời chúc.
- Giữ cú pháp JSON hợp lệ: dấu ngoặc kép, không có dấu phẩy sau phần tử cuối.
- Lời chúc được rút ngẫu nhiên, không lặp trong một vòng cho đến khi đã rút hết.
- Mỗi hộp quà giữ nguyên lời chúc sau khi mở. Khi mở hết quà, bấm nút để treo một lượt mới.
- Sửa file nguồn rồi build lại khi cập nhật website đã triển khai. Trong lúc chạy dev, tải lại trang sau khi sửa.

## Tương tác

- Kéo chuột hoặc vuốt ngang trên cây để xoay. Máy tính có thêm hai nút xoay.
- Chạm **Lắc cây nhận quà**: mỗi lần rơi tối đa hai hộp, có thời gian chờ để tránh thao tác chồng nhau.
- Chạm hộp đã rơi để mở. Hộp quà mở rồi vẫn xem lại được.
- Thiệp chứa mèo Giáng sinh và chú thích vui, có thể đổi bằng `cat` (0–3) và `catCaption` trong `public/messages.json`. Không có nút lưu/tải thiệp.
- Mỗi hộp còn tặng một món quà yêu thương ngẫu nhiên như nụ hôn, cái ôm, cacao hoặc buổi hẹn. Sửa danh sách tại `public/gifts.json`: mỗi quà gồm `id` duy nhất, `emoji`, `title`, `description`. Trong một lượt rút, quà không lặp cho đến khi hết danh sách. Mở lại cùng hộp sẽ thấy đúng món quà đã rút; quà được lưu cùng lời chúc trong bộ sưu tập.
- **Những lời chúc đã mở** xem lại bộ sưu tập trong trình duyệt hiện tại.
- Nhạc nền Giáng sinh và hiệu ứng lắc cây, quà chạm tuyết, bật nắp và chuông mở quà được tổng hợp bằng Web Audio. Âm thanh tự bắt đầu sau lần chạm hoặc nhấn phím đầu tiên, theo giới hạn tự phát của trình duyệt. Không có công tắc loa.
- Website tôn trọng tùy chọn giảm chuyển động của thiết bị.
- Dây đèn tự chuyển nhẹ giữa vàng ấm, đỏ–xanh Giáng sinh, xanh băng và pastel. Có thể đổi các màu trong `lightPalettes` ở `src/scene.ts`. Chế độ giảm chuyển động giữ bảng màu vàng ấm.

## Lắc trên điện thoại

Mở bản triển khai HTTPS trên điện thoại. Cảm biến lắc tự hoạt động trên trình duyệt cho phép. Trên iPhone Safari, chạm **Mở quà của anh** hoặc **Lắc nhận quà** một lần, rồi chọn **Cho phép** trong câu hỏi về chuyển động. Trang xin quyền ngay trong sự kiện `click` để đáp ứng yêu cầu kích hoạt của Safari; không dùng `pointerdown` cho bước này. Không có công tắc bật/tắt riêng. Nếu không hỗ trợ hoặc không cấp quyền, nút nhận quà vẫn hoạt động. Website không dùng camera.

Bộ nhận diện trong `src/motion.ts` theo dõi gia tốc theo từng trục để nhận được cả những cú lắc trái–phải có độ lớn bằng nhau, ưu tiên gia tốc đã loại trọng lực và có phương án dự phòng. Cần hai nhịp chuyển động, có thời gian chờ để tránh rơi quà liên tục. Chạy `npm test` để kiểm tra nhận diện và luồng xin quyền. Việc thử lắc thật vẫn cần iPhone có cảm biến.

Địa chỉ `127.0.0.1` chỉ dành cho máy đang chạy. Để thử trên điện thoại nên triển khai bản tĩnh lên HTTPS; truy cập IP LAN qua HTTP không bảo đảm cảm biến hoạt động.

## Dữ liệu và tài nguyên

Lời chúc đã mở và lịch sử rút được lưu bằng `localStorage` trong thiết bị hiện tại. Không đồng bộ giữa thiết bị; xóa dữ liệu trình duyệt sẽ mất bộ sưu tập. Nếu bộ nhớ bị chặn, trải nghiệm tiếp tục trong phiên hiện tại.

Mô hình cây, hộp quà, ngôi sao, texture sáng và nhạc đều được tạo bằng mã. Font chữ tải từ Google Fonts, có font dự phòng nếu không có mạng. Không có API bí mật hoặc tài khoản dịch vụ trong frontend.

## Thay nhạc nền bằng file riêng

Chép file MP3/M4A bạn được phép sử dụng vào `public/audio/christmas.mp3`, rồi sửa `public/audio.json`:

```json
{
  "backgroundFile": "audio/christmas.mp3",
  "backgroundVolume": 0.28,
  "effectsVolume": 0.7
}
```

Để `backgroundFile` rỗng sẽ phát giai điệu Giáng sinh dự phòng. `referenceVideo` chỉ ghi lại link YouTube tham khảo; link trang YouTube không phải file audio và không được dùng làm nguồn MP3. Hiệu ứng luôn chạy riêng và nhạc nền giảm âm lượng khi mở quà.

## Thiệp QR trái tim

Link QR sử dụng `/?from=heart`. Khi mở link này, người nhận sẽ thấy lời chào **Giáng sinh bình an, gửi em iuuu** trước khi vào cây thông. Link thông thường mở thẳng trải nghiệm cây thông.

Sau khi deploy lên HTTPS, có thể tạo thiệp PNG chia sẻ, QR trái tim riêng và PDF khổ A6 bằng:

```sh
python -m pip install qrcode Pillow reportlab opencv-python numpy
python scripts/create_card.py https://ten-du-an.vercel.app
```

Script dùng font Arial và Cambria trong `C:/Windows/Fonts`; tạo file trong `output/card` (không đưa lên Git). Mã QR giữ vùng trắng bao quanh, dùng mức sửa lỗi H và được kiểm tra quét lại trên cả thiệp đầy đủ lẫn ảnh thu nhỏ. Không bóp méo ma trận QR để tạo hình trái tim.

## Cập nhật bản Vercel

Website đã được triển khai production bằng Vercel CLI vào team `quangdz6`, project `qua-giang-sinh`. Sau khi đăng nhập và liên kết project, cập nhật bằng `npx vercel --prod`.

Kết nối tự deploy từ GitHub chưa được bật vì tài khoản Vercel chưa có GitHub Login Connection. Khi cần, liên kết GitHub trong Vercel Account Settings → Authentication rồi chạy `npx vercel git connect`. Việc này không ảnh hưởng website production hiện tại.
