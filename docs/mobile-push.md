# Nghiệm thu lời nhắc tư thế trên điện thoại

Ứng dụng đăng ký bằng UUID của bản cài và phiên đăng nhập đang hoạt động. Cài đặt thuộc riêng từng điện thoại. Khi chuyển tài khoản, ứng dụng gỡ đăng ký cũ trước khi xin token Expo cho tài khoản mới, kể cả khi công tắc tắt. Khi người dùng đổi quyền hoặc token, ứng dụng cập nhật đăng ký. Nếu logout khi mất mạng, ứng dụng thu hồi phiên khi chạy lại với kết nối. Trong thời gian chờ đồng bộ, máy chủ có thể vẫn gửi lời nhắc chung.

Ứng dụng dùng cùng thông báo push khi đang mở, ở nền và đã đóng. Socket.IO có nhiệm vụ cập nhật trạng thái trên giao diện. Push mới hết hạn 30 giây sau thời điểm Desktop phát sinh cảnh báo. Giới hạn gửi là một lần cho mỗi loại trong 5 phút. Màn hình khóa chỉ hiện “Đến lúc kiểm tra tư thế”. Fast Refresh, Expo Go hoặc bundle export không chứng minh luồng hệ điều hành.

## Chuẩn bị

1. Liên kết dự án EAS thuộc nhóm bằng `npx eas-cli@latest init`. App đọc mã dự án của EAS, hoặc biến `EXPO_PUBLIC_EXPO_PROJECT_ID` khi cần chỉ định rõ dự án thử.
2. Android giữ package `vn.kltn.posture`. Đặt `GOOGLE_SERVICES_JSON` thành đường dẫn tệp cấu hình Firebase của package đó hoặc tạo biến kiểu file trên môi trường EAS Preview. Cấp thông tin gửi FCM v1 cho dự án Expo qua EAS Credentials. iOS dùng bundle ID `vn.kltn.posture`, khai báo thiết bị cài bản nội bộ, thiết lập APNs và provisioning của nhóm. Kiểm thông tin dự án và package/bundle ID khớp trước khi build. [Thiết lập Expo push](https://docs.expo.dev/push-notifications/push-notifications-setup/)
3. Đặt `EXPO_PUBLIC_API_URL` trỏ tới Gateway thử nghiệm mà điện thoại có thể truy cập. Bật `NOTIFICATION_PUSH_ENABLED=true` ở Backend thử nghiệm. Dùng `npx eas-cli@latest build --profile preview --platform android` hoặc `--platform ios` và cài đúng bản native build trên máy thử.
4. Ghi model máy, phiên bản OS, mã bản build, thời điểm đầu cảnh báo, thời điểm hiển thị và số thông báo. Dùng loại cảnh báo khác hoặc chờ hết cửa sổ 5 phút giữa các lượt. Che token, mã bản cài và thông tin tài khoản trong ảnh/video.

## Bảng ca nghiệm thu

| Ca thử | Kỳ vọng | Bằng chứng thiết bị |
| --- | --- | --- |
| Mở app và Desktop bắt đầu cảnh báo | Giao diện cập nhật BAD, một banner push | Chờ máy thật |
| Đưa app xuống nền, đưa lên đúng lúc push đến | Một thông báo, không phát thêm từ bản tin Socket.IO | Chờ máy thật |
| Đóng bình thường rồi tạo cảnh báo còn hạn | Thấy lời nhắc chung ở màn hình khóa hoặc khay hệ thống | Chờ máy thật |
| Điện thoại mất mạng, nối lại trong và sau 30 giây | Ghi kết quả thực tế của ca nối sớm; ca nối sau hạn bỏ thông báo đang chờ | Chờ máy thật |
| Desktop gửi bù cả bắt đầu và kết thúc trong cùng lô | Không thấy lời nhắc của đợt đã kết thúc | Chờ máy thật |
| Cùng tài khoản trên hai điện thoại, tắt riêng một máy | Chỉ máy còn bật nhận lời nhắc mới | Chờ máy thật |
| Tắt quyền hệ điều hành rồi mở lại app | Hệ điều hành không hiện lời nhắc, đăng ký được gỡ khi đồng bộ | Chờ máy thật |
| Đổi từ tài khoản A sang B trên cùng máy | Sau đồng bộ chỉ nhận cảnh báo mới của B nếu đã bật | Chờ máy thật |
| Android Buộc dừng qua Cài đặt hệ điều hành | Ghi riêng kết quả trước và sau khi mở app lại | Chờ máy thật |

Quy tắc toàn bộ ca app đóng chỉ đạt sau khi quan sát được thông báo thật. Ticket Expo và receipt FCM/APNs chỉ chứng minh các bước tiếp nhận trên máy chủ. [Hành vi push theo trạng thái ứng dụng](https://docs.expo.dev/push-notifications/what-you-need-to-know/)
