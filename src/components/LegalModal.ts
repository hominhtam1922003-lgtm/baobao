/**
 * ĐIỀU KHOẢN & QUY ĐỊNH YUBAO — BẢN 1.1 (NGUYÊN VĂN 11 MỤC TỪ PHẦN G CỦA YUBAO-WORLD-TONG-HOP.md).
 * - Chỉ 1 mục pháp lý duy nhất (không tách lẻ 3 tab cũ).
 * - Cổng bắt buộc sau khi đăng nhập / đăng ký xác minh OTP: phải đọc và bấm "Chấp nhận / Đồng ý"
 *   mới vào được game; lưu bằng chứng chấp nhận phía server Worker/KV ({ uid, version, acceptedAt }).
 * - Trong Cài đặt luôn có mục đọc lại bất cứ lúc nào.
 */

import { TURNSTILE_VERIFY_ENDPOINT } from '../services/firebaseConfig';
import { escapeHtml } from '../utils/html';

export type LegalDocKind = 'privacy' | 'terms' | 'refund';

export const TERMS_VERSION = '1.1';
export const TERMS_ACCEPTED_STORAGE_PREFIX = 'yubao-world-terms-accepted-v';

const WORKER_BASE = TURNSTILE_VERIFY_ENDPOINT.replace(/\/verify-turnstile\/?$/, '');

export interface TermsSection {
  heading: string;
  paragraphs: string[];
}

export const TERMS_INTRO_PARAGRAPHS: string[] = [
  'Phiên bản: 1.1 — Đơn vị vận hành: Yubao (yubao.online) — Liên hệ: nihao@yubao.online',
  'Tài liệu này là toàn bộ điều khoản sử dụng, quy định cộng đồng, chính sách bảo mật và miễn trừ trách nhiệm của ứng dụng/web Yubao (gồm phần học tiếng Trung và thế giới trong game "Yubao World"). Khi tạo tài khoản, người dùng phải đọc và bấm "Chấp nhận" — việc bấm Chấp nhận đồng nghĩa người dùng đồng ý với toàn bộ tài liệu này. Tài liệu này cũng luôn có sẵn trong mục Cài đặt → Điều khoản & Quy định để đọc lại bất cứ lúc nào.',
  'Tài liệu này được soạn theo pháp luật Việt Nam, gồm: Bộ luật Dân sự 2015 · Luật Bảo vệ quyền lợi người tiêu dùng 2023 · Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân · Nghị định 147/2024/NĐ-CP về quản lý dịch vụ Internet và thông tin trên mạng (phần trò chơi điện tử).',
];

export const TERMS_SECTIONS_V1_1: TermsSection[] = [
  {
    heading: '1. Tài khoản',
    paragraphs: [
      '1.1. Người dùng đăng ký tài khoản bằng email hoặc tài khoản Google. Mỗi người chỉ dùng tài khoản của chính mình; cấm mua bán, cho thuê, cho mượn hoặc chuyển nhượng tài khoản.',
      '1.2. Người dùng nhỏ tuổi (theo Điều 20 Nghị định 13/2023/NĐ-CP và quy định về trò chơi điện tử tại Nghị định 147/2024/NĐ-CP): Trẻ em từ đủ 7 tuổi trở lên, việc sử dụng dịch vụ cần sự đồng ý của chính trẻ và của cha mẹ hoặc người giám hộ. Người chơi dưới 16 tuổi trong Yubao World: tài khoản do cha mẹ hoặc người giám hộ đăng ký bằng thông tin của cha mẹ/người giám hộ và chịu trách nhiệm giám sát thời gian chơi, nội dung chơi của trẻ. Yubao có thể yêu cầu xác minh tuổi trước khi xử lý dữ liệu cá nhân của trẻ em theo quy định pháp luật.',
      '1.3. Theo quy định về cung cấp trò chơi điện tử trên mạng, tài khoản tham gia Yubao World có thể phải xác thực bằng số điện thoại di động tại Việt Nam khi tính năng này được áp dụng; tài khoản chưa xác thực có thể bị giới hạn tham gia phần World.',
      '1.4. Người dùng tự chịu trách nhiệm bảo mật mật khẩu và mọi hoạt động diễn ra dưới tài khoản của mình. Yubao không bao giờ yêu cầu mật khẩu qua chat, email hay bất kỳ kênh nào ngoài màn hình đăng nhập chính thức.',
      '1.5. Thông tin đăng ký phải trung thực. Tài khoản dùng thông tin giả mạo để trục lợi hoặc quấy rối có thể bị khóa theo Mục 9.',
    ],
  },
  {
    heading: '2. Quy định cộng đồng & ứng xử trong game',
    paragraphs: [
      '2.1. Yubao World là môi trường có nhiều người chơi cùng lúc, gồm cả người dùng nhỏ tuổi. Các hành vi sau bị cấm tuyệt đối: (a) Xin, dụ hoặc trao đổi thông tin cá nhân của người khác: số điện thoại, địa chỉ nhà, trường học, nơi ở, tuổi thật, tài khoản mạng xã hội (Zalo, Facebook, Instagram, TikTok, Discord…), hoặc rủ người khác chuyển qua ứng dụng khác để nói chuyện, rủ gặp mặt ngoài đời; (b) Gạ gẫm, dụ dỗ dưới mọi hình thức, kể cả hứa tặng Xu/Ngọc/vật phẩm để dụ người khác nhắn riêng hoặc làm theo yêu cầu; (c) Chửi bới, xúc phạm, bắt nạt, phân biệt đối xử, quấy rối người chơi khác; (d) Gửi nội dung phản cảm, bạo lực, đồi trụy, lừa đảo, hoặc liên kết (link) lạ ra ngoài game; (e) Gian lận, lợi dụng lỗi game (bug) để trục lợi, dùng phần mềm thứ ba can thiệp vào game; (f) Mạo danh nhân viên Yubao, quản trị viên hoặc người chơi khác.',
      '2.2. Hệ thống lọc tự động: mọi tin nhắn chat đều qua bộ lọc. Tin nhắn chứa nội dung xin thông tin cá nhân, gạ gẫm, link lạ, số điện thoại hoặc từ ngữ bị cấm sẽ bị chặn không gửi được. Đây là biện pháp bảo vệ tự động và không cần thông báo trước từng trường hợp.',
      '2.3. Thang xử lý vi phạm: cảnh báo → khóa chat tạm thời (24 giờ) → khóa chat dài hạn hoặc khóa tài khoản, tùy mức độ và số lần tái phạm. Trường hợp nghiêm trọng (gạ gẫm trẻ em, lừa đảo) có thể bị khóa tài khoản ngay lần đầu và được ghi nhận để xử lý theo pháp luật.',
      '2.4. Người dùng có công cụ Chặn và Báo cáo trong thẻ hồ sơ của mọi người chơi. Báo cáo được gửi kèm ngữ cảnh chat gần nhất cho quản trị viên xem xét.',
      '2.5. Chat riêng chỉ hoạt động giữa những người đã kết bạn trong game. Người dùng hoàn toàn có quyền từ chối lời mời kết bạn và chặn bất kỳ ai mà không cần lý do.',
      '2.6. Thời gian chơi của người dưới 18 tuổi (theo Nghị định 147/2024/NĐ-CP): hệ thống quản lý thời gian chơi trong ngày của người chơi dưới 18 tuổi không quá 60 phút đối với Yubao World. Khi hết thời gian cho phép, phần World sẽ tạm dừng tới ngày hôm sau; phần học tập không bị giới hạn bởi quy định này. Với mọi người chơi, thông tin khuyến cáo "Chơi quá 180 phút một ngày sẽ ảnh hưởng xấu đến sức khỏe" được hiển thị bằng dòng chữ nhỏ ở góc trên màn hình trong quá trình chơi, kèm thông báo nhắc nhở khi chơi đủ 3 giờ và mỗi 1 giờ sau đó.',
    ],
  },
  {
    heading: '3. An toàn trẻ em',
    paragraphs: [
      '3.1. Yubao thiết kế các lớp bảo vệ mặc định cho người dùng nhỏ tuổi: lọc chat tự động (Mục 2.2), quản lý thời gian chơi (Mục 2.6), không có tìm kiếm video tự do trong rạp phim (chỉ phát danh sách đã duyệt hoặc phòng riêng giữa bạn bè), không có giao dịch giữa người chơi (Mục 4.3).',
      '3.2. Yubao không khuyến khích người dùng chia sẻ bất kỳ thông tin cá nhân thật nào trong game, kể cả với người tự xưng là bạn bè quen qua game.',
      '3.3. Cha mẹ/người giám hộ phát hiện nội dung hoặc hành vi không phù hợp có thể liên hệ nihao@yubao.online để được hỗ trợ xử lý, kể cả yêu cầu khóa/xóa tài khoản của con em mình.',
    ],
  },
  {
    heading: '4. Tiền tệ ảo, vật phẩm và thanh toán',
    paragraphs: [
      '4.1. Trong game có các đơn vị ảo: Xu, Ngọc (gồm Ngọc nạp và Ngọc Khóa nhận từ hoạt động miễn phí). Xu, Ngọc và mọi vật phẩm trong game chỉ có giá trị sử dụng trong Yubao, không phải tiền, không có giá trị tiền mặt, không được quy đổi, rút ra hay mua bán bằng tiền thật ngoài các kênh nạp chính thức của Yubao.',
      '4.2. Nạp Ngọc thực hiện qua cổng thanh toán SePay theo các gói niêm yết trong ứng dụng. Giao dịch thành công khi hệ thống đối tác xác nhận đã nhận tiền; Ngọc được cộng vào đúng tài khoản đã tạo đơn. Người dùng cần kiểm tra đúng tài khoản và gói trước khi thanh toán.',
      '4.3. Không tồn tại giao dịch giữa người chơi: game không có chức năng chuyển Xu/Ngọc/vật phẩm giữa các tài khoản, không có chợ mua bán giữa người chơi. Mọi mua bán chỉ diễn ra giữa người chơi và hệ thống theo giá niêm yết. Quy định này đồng thời tuân thủ khoản 5 Điều 57 Nghị định 147/2024/NĐ-CP (người chơi không mua, bán vật phẩm ảo, đơn vị ảo, điểm thưởng giữa những người chơi với nhau). Bất kỳ lời rủ rê mua bán, trao đổi ngoài hệ thống đều là lừa đảo — Yubao không chịu trách nhiệm và khuyến nghị người dùng báo cáo ngay.',
      '4.4. Hoàn tiền: giao dịch nạp tiền đã hoàn tất và Ngọc đã được cộng vào tài khoản thì không hoàn lại, trừ trường hợp lỗi kỹ thuật từ phía Yubao/đối tác thanh toán khiến người dùng mất tiền mà không nhận được Ngọc, hoặc theo quy định bắt buộc của pháp luật Việt Nam. Yêu cầu hỗ trợ gửi về nihao@yubao.online kèm mã giao dịch.',
      '4.5. Ngọc Khóa (ngọc miễn phí) chỉ dùng được cho các vật phẩm được gắn nhãn cho phép, không tính vào cấp VIP và không thay thế được Ngọc nạp cho các vật phẩm giới hạn (LIMITED) — theo đúng quy định hiển thị trong game.',
      '4.6. Giá vật phẩm, gói nạp và tỷ lệ trong game có thể được điều chỉnh để cân bằng hệ thống; điều chỉnh áp dụng cho giao dịch phát sinh sau thời điểm điều chỉnh và không làm thay đổi vật phẩm người dùng đã sở hữu. Đối với dịch vụ liên tục (gói VIP/thẻ tháng…), nếu giá thay đổi trong quá trình sử dụng, Yubao sẽ thông báo trước và người dùng có quyền chấm dứt dịch vụ trước khi giá mới áp dụng.',
    ],
  },
  {
    heading: '5. Nội dung và sở hữu trí tuệ',
    paragraphs: [
      '5.1. Toàn bộ nội dung của Yubao (giao diện, hình ảnh, nhân vật Bao, dữ liệu bài học, mã nguồn) thuộc quyền sở hữu của Yubao hoặc bên cấp phép hợp pháp. Người dùng không được sao chép, phân phối lại hoặc khai thác thương mại khi chưa có đồng ý bằng văn bản.',
      '5.2. Video trong Rạp Phim được phát qua trình nhúng chính thức của YouTube (YouTube IFrame Player API) theo Điều khoản dịch vụ của YouTube; bản quyền video thuộc về chủ sở hữu video. Video bị chủ sở hữu tắt tính năng nhúng sẽ không phát được và Yubao không can thiệp để vượt qua giới hạn đó.',
      '5.3. Nhạc trong Quán Café chỉ sử dụng các bản nhạc thuộc phạm vi công cộng (CC0) hoặc có giấy phép cho phép sử dụng thương mại (ví dụ Pixabay Music); thông tin tác giả và giấy phép của từng bản nhạc được hiển thị trong game tại bảng "Đang phát".',
      '5.4. Dữ liệu học tập sử dụng các nguồn mở có giấy phép: dữ liệu chữ Hán (Make Me A Hanzi — giấy phép Arphic), từ điển CC-CEDICT, câu ví dụ Tatoeba, dữ liệu HSK cộng đồng — chi tiết ghi công đầy đủ trong mục Giới thiệu Yubao & Giấy phép dữ liệu của ứng dụng.',
      '5.5. Nội dung do người dùng tạo trong game (tin nhắn chat, tên nhân vật, cách trang trí nhà) thuộc trách nhiệm của chính người dùng đó. Tên nhân vật và nội dung vi phạm Mục 2 có thể bị xóa/đổi mà không cần báo trước.',
      '5.6. Giấy phép nội dung người dùng: khi đăng/tạo nội dung trong game, người dùng cấp cho Yubao quyền sử dụng nội dung đó trong phạm vi cần thiết để vận hành dịch vụ (hiển thị cho người chơi khác, lưu trữ, sao lưu). Quyền sở hữu nội dung vẫn thuộc về người dùng; Yubao không dùng nội dung người dùng cho mục đích thương mại ngoài dịch vụ.',
      '5.7. Dịch vụ của bên thứ ba: một số tính năng vận hành trên nền tảng của bên thứ ba (Google/Firebase, Cloudflare, YouTube, SePay) và đồng thời chịu sự điều chỉnh của điều khoản của các bên đó. Yubao không kiểm soát nội dung và chính sách của bên thứ ba.',
    ],
  },
  {
    heading: '6. Chính sách bảo mật & dữ liệu cá nhân',
    paragraphs: [
      '6.1. Dữ liệu Yubao thu thập: email đăng ký, tên hiển thị, tiến độ học tập, dữ liệu trong game (vật phẩm, Xu/Ngọc, bạn bè, cài đặt), và dữ liệu kỹ thuật cần cho vận hành (thiết bị, lỗi ứng dụng). Khi áp dụng xác thực cho phần World (Mục 1.3), Yubao thu thập thêm họ tên, ngày sinh và số điện thoại theo đúng quy định pháp luật về trò chơi điện tử. Yubao không thu thập danh bạ, vị trí chính xác, hay nội dung ngoài ứng dụng.',
      '6.2. Mục đích sử dụng: vận hành tài khoản và đồng bộ tiến độ giữa các thiết bị, xử lý thanh toán, bảo vệ an toàn cộng đồng (bao gồm việc lưu trữ báo cáo và tin nhắn bị chặn theo Mục 2), và cải thiện chất lượng dịch vụ. Yubao không bán dữ liệu cá nhân cho bên thứ ba.',
      '6.3. Lưu trữ & đối tác hạ tầng: dữ liệu được lưu trên hạ tầng Firebase (Google) và Cloudflare; thanh toán xử lý qua SePay và ngân hàng — Yubao không lưu thông tin thẻ/tài khoản ngân hàng của người dùng.',
      '6.4. Quyền của người dùng (theo Nghị định 13/2023/NĐ-CP về bảo vệ dữ liệu cá nhân): người dùng có quyền xem, chỉnh sửa thông tin trong Cài đặt; yêu cầu xóa tài khoản và dữ liệu qua nihao@yubao.online — yêu cầu hợp lệ được xử lý trong vòng 30 ngày. Xóa tài khoản là không thể khôi phục: toàn bộ tiến độ, Xu/Ngọc và vật phẩm sẽ mất vĩnh viễn.',
      '6.5. Dữ liệu cá nhân của trẻ em (Điều 20 Nghị định 13/2023/NĐ-CP): việc xử lý luôn theo nguyên tắc vì lợi ích tốt nhất của trẻ em. Cha mẹ hoặc người giám hộ có quyền rút lại sự đồng ý bất cứ lúc nào qua nihao@yubao.online; khi đó Yubao sẽ ngừng xử lý và xóa dữ liệu cá nhân của trẻ, trừ trường hợp pháp luật yêu cầu lưu giữ.',
      '6.6. Sự cố dữ liệu: khi phát hiện sự cố xâm phạm dữ liệu cá nhân, Yubao sẽ thông báo cho cơ quan có thẩm quyền và người dùng bị ảnh hưởng theo đúng thời hạn Nghị định 13/2023/NĐ-CP quy định.',
      '6.7. Tin nhắn chat được lưu trữ trong thời hạn cần thiết cho vận hành và an toàn cộng đồng; tin nhắn bị hệ thống chặn và báo cáo người dùng có thể được lưu lâu hơn để phục vụ việc xử lý vi phạm.',
    ],
  },
  {
    heading: '7. Miễn trừ trách nhiệm',
    paragraphs: [
      '7.1. Dịch vụ được cung cấp theo hiện trạng ("as is"). Yubao nỗ lực vận hành ổn định nhưng không cam kết dịch vụ không bao giờ gián đoạn, mất dữ liệu do sự cố hạ tầng của đối tác, hoặc tương thích với mọi thiết bị.',
      '7.2. Yubao không chịu trách nhiệm về: (a) nội dung video YouTube và trang web của bên thứ ba được nhúng/liên kết; (b) thiệt hại phát sinh từ việc người dùng tự ý giao dịch, trao đổi ngoài hệ thống với người chơi khác (đã cảnh báo tại Mục 4.3); (c) việc người dùng tự tiết lộ thông tin cá nhân của mình bất chấp các lớp bảo vệ và cảnh báo trong tài liệu này; (d) mất mát do người dùng để lộ mật khẩu tài khoản của mình.',
      '7.3. Giới hạn trách nhiệm: trong phạm vi pháp luật cho phép, tổng trách nhiệm bồi thường của Yubao đối với một người dùng không vượt quá tổng số tiền người dùng đó đã nạp vào tài khoản trong 3 tháng gần nhất trước thời điểm phát sinh sự cố. Giới hạn này không áp dụng đối với: (a) trách nhiệm mà pháp luật Việt Nam không cho phép hạn chế hoặc loại trừ; (b) thiệt hại do lỗi cố ý của Yubao; (c) trách nhiệm bồi thường bắt buộc theo quy định của Luật Bảo vệ quyền lợi người tiêu dùng.',
      '7.4. Yubao đã triển khai các biện pháp an toàn hợp lý (lọc chat, chặn/báo cáo, giới hạn chat riêng) nhưng không thể đảm bảo loại bỏ tuyệt đối mọi hành vi vi phạm của người dùng khác; người dùng và phụ huynh nên chủ động sử dụng các công cụ an toàn được cung cấp.',
      '7.5. Không điều khoản nào trong tài liệu này hạn chế hoặc loại trừ quyền khiếu nại, khởi kiện và yêu cầu cơ quan quản lý nhà nước xử lý của người dùng theo pháp luật Việt Nam.',
    ],
  },
  {
    heading: '8. Thay đổi điều khoản',
    paragraphs: [
      '8.1. Tài liệu này có số phiên bản. Khi có thay đổi quan trọng, Yubao sẽ thông báo trong ứng dụng trước khi áp dụng và yêu cầu người dùng đọc, bấm Chấp nhận lại ở lần đăng nhập tiếp theo mới tiếp tục sử dụng được.',
      '8.2. Người dùng không đồng ý với phiên bản mới có quyền chấm dứt sử dụng: ngừng dùng dịch vụ và yêu cầu xóa tài khoản theo Mục 6.4. Việc tiếp tục sử dụng sau khi phiên bản mới có hiệu lực được hiểu là đã chấp nhận phiên bản đó (sau khi đã được thông báo và yêu cầu chấp nhận lại theo Mục 8.1).',
    ],
  },
  {
    heading: '9. Khóa và chấm dứt tài khoản',
    paragraphs: [
      '9.1. Yubao có quyền khóa chat, khóa tạm thời hoặc khóa vĩnh viễn tài khoản vi phạm tài liệu này, đặc biệt là các vi phạm tại Mục 2.1. Việc khóa được thực hiện dựa trên bằng chứng từ hệ thống lọc, nhật ký và báo cáo đã kiểm chứng, không dựa trên suy đoán. Khi tài khoản bị khóa vĩnh viễn do vi phạm, Xu/Ngọc và vật phẩm trong tài khoản không được hoàn lại hay chuyển nhượng.',
      '9.2. Người dùng có quyền tự xóa tài khoản bất cứ lúc nào theo Mục 6.4.',
      '9.3. Tài khoản bị khóa do nhầm lẫn có thể khiếu nại qua nihao@yubao.online trong vòng 30 ngày kể từ ngày bị khóa; Yubao xem xét và phản hồi kết quả kèm lý do.',
    ],
  },
  {
    heading: '10. Luật áp dụng & giải quyết tranh chấp',
    paragraphs: [
      '10.1. Tài liệu này được điều chỉnh bởi pháp luật Việt Nam.',
      '10.2. Mọi thắc mắc, tranh chấp phát sinh sẽ được ưu tiên giải quyết qua thương lượng thông qua kênh hỗ trợ nihao@yubao.online; nếu không đạt được thỏa thuận, người dùng có quyền yêu cầu cơ quan quản lý nhà nước về bảo vệ quyền lợi người tiêu dùng xử lý hoặc khởi kiện tại tòa án có thẩm quyền theo pháp luật Việt Nam.',
    ],
  },
  {
    heading: '11. Điều khoản chung',
    paragraphs: [
      '11.1. Hiệu lực từng phần: nếu một điều khoản trong tài liệu này bị cơ quan có thẩm quyền tuyên không có hiệu lực, các điều khoản còn lại vẫn giữ nguyên hiệu lực.',
      '11.2. Giải thích: khi một điều khoản có nhiều cách hiểu, cách hiểu có lợi hơn cho người tiêu dùng được ưu tiên áp dụng, phù hợp Luật Bảo vệ quyền lợi người tiêu dùng 2023.',
      '11.3. Bất khả kháng: Yubao không chịu trách nhiệm về việc gián đoạn dịch vụ do sự kiện bất khả kháng (thiên tai, chiến tranh, sự cố hạ tầng diện rộng, yêu cầu của cơ quan nhà nước…); trong trường hợp đó Yubao sẽ nỗ lực khôi phục dịch vụ sớm nhất có thể.',
      '11.4. Toàn bộ thỏa thuận: tài liệu này là toàn bộ thỏa thuận giữa người dùng và Yubao về việc sử dụng dịch vụ, thay thế mọi thỏa thuận/tra đổi trước đó về cùng nội dung.',
      'Hết. Bằng việc bấm "Chấp nhận" khi tạo tài khoản, người dùng xác nhận đã đọc, hiểu và đồng ý với toàn bộ Điều khoản & Quy định này.',
    ],
  },
];

function termsKey(uid?: string | null): string {
  return `${TERMS_ACCEPTED_STORAGE_PREFIX}${TERMS_VERSION}:${uid || 'guest'}`;
}

export function hasAcceptedTerms(uid?: string | null): boolean {
  try {
    return Boolean(localStorage.getItem(termsKey(uid)));
  } catch {
    return false;
  }
}

export function markTermsAccepted(uid?: string | null): void {
  try {
    localStorage.setItem(termsKey(uid), new Date().toISOString());
  } catch {
    // Bỏ qua nếu storage bị hạn chế
  }
}

export async function recordTermsAcceptanceOnServer(
  idToken: string | null | undefined,
): Promise<{ ok: boolean; acceptedAt?: string; error?: string }> {
  if (!idToken || typeof fetch === 'undefined') return { ok: false, error: 'no-token' };
  try {
    const res = await fetch(`${WORKER_BASE}/legal/accept`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ version: TERMS_VERSION }),
    });
    if (!res.ok) return { ok: false, error: `http-${res.status}` };
    const data = (await res.json().catch(() => ({}))) as { ok?: boolean; acceptedAt?: string };
    return { ok: Boolean(data.ok), acceptedAt: data.acceptedAt };
  } catch {
    return { ok: false, error: 'network-error' };
  }
}

/** Làn 4 (N-043): Đối chiếu trạng thái chấp nhận Điều khoản v1.1 trên server khi đăng nhập lại. */
export async function checkTermsStatusOnServer(
  idToken: string | null | undefined,
): Promise<{ ok: boolean; accepted: boolean; version: string | null }> {
  if (!idToken || typeof fetch === 'undefined') return { ok: false, accepted: false, version: null };
  try {
    const res = await fetch(`${WORKER_BASE}/legal/status`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) return { ok: false, accepted: false, version: null };
    const data = (await res.json().catch(() => ({}))) as { accepted?: boolean; version?: string | null };
    return { ok: true, accepted: Boolean(data.accepted), version: data.version ?? null };
  } catch {
    return { ok: false, accepted: false, version: null };
  }
}

/** N-068: Mục Giới thiệu Yubao & Giấy phép dữ liệu (CC-CEDICT · Make Me A Hanzi · NĐ 147/2024). */
export function openAboutAndLicensesModal(): void {
  document.querySelector('.legal-modal-backdrop')?.remove();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop legal-modal-backdrop';
  backdrop.style.zIndex = '96';
  backdrop.innerHTML = `
    <div class="modal-card" role="dialog" aria-modal="true" aria-label="Giới thiệu Yubao & Giấy phép dữ liệu" style="width:min(560px,calc(100vw - 24px));max-height:85vh;overflow-y:auto;padding:20px;border-radius:22px;background:#FAF6F0;border:2px solid #5C4033;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="margin:0;font-size:19px;color:#352832;">Giới thiệu Yubao &amp; Giấy phép dữ liệu</h3>
        <button type="button" class="btn btn-sm btn-soft" data-about-close>✕</button>
      </div>
      <div style="font-size:13px;line-height:1.6;color:#475569;display:flex;flex-direction:column;gap:8px;">
        <p style="margin:0;"><strong>Yubao World</strong> là nền tảng học tiếng Trung kết hợp thế giới 2D an toàn cho học viên Việt Nam.</p>
        <p style="margin:0;"><strong>Nguồn dữ liệu từ điển &amp; nét viết:</strong> sử dụng bộ dữ liệu mở <strong>CC-CEDICT</strong> (giấy phép CC BY-SA 4.0) và <strong>Make Me A Hanzi</strong> (giấy phép LGPL / Arphic Public License) phục vụ hiển thị nghĩa, pinyin và thứ tự nét viết tay.</p>
        <p style="margin:0;"><strong>Tuân thủ bảo vệ trẻ em &amp; dữ liệu cá nhân:</strong> Áp dụng phân loại độ tuổi theo NĐ 147/2024/NĐ-CP (dưới 18 tuổi tối đa 60 phút/ngày trong Yubao World; phần Học không giới hạn) và NĐ 13/2023/NĐ-CP Điều 20. Kênh liên hệ quyền dữ liệu trẻ em: <strong>nihao@yubao.online</strong> (xử lý yêu cầu xóa hợp lệ trong 30 ngày).</p>
      </div>
    </div>
  `;
  const close = () => backdrop.remove();
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  backdrop.querySelector('[data-about-close]')?.addEventListener('click', close);
  document.body.appendChild(backdrop);
}

function renderTermsBodyHtml(): string {
  return `
    <div style="padding:12px 14px;border-radius:14px;background:#FFF7EB;border:1.5px solid #F5C443;margin-bottom:10px;display:flex;flex-direction:column;gap:6px;">
      ${TERMS_INTRO_PARAGRAPHS.map((p) => `<p style="margin:0;font-size:12.5px;line-height:1.55;color:#3B2A2E;">${escapeHtml(p)}</p>`).join('')}
    </div>
    ${TERMS_SECTIONS_V1_1.map(
      (sec) => `
      <div style="padding:12px 14px;border-radius:14px;background:#FFFFFF;border:1.5px solid #EAE2D7;margin-bottom:10px;">
        <div style="font-weight:800;font-size:14px;color:#1F1B2E;margin-bottom:6px;">${escapeHtml(sec.heading)}</div>
        ${sec.paragraphs.map((p) => `<p style="margin:0 0 6px;font-size:12.8px;line-height:1.6;color:#475569;">${escapeHtml(p)}</p>`).join('')}
      </div>`,
    ).join('')}
  `;
}

/** Mở đọc lại toàn văn Điều khoản & Quy định v1.1 bất cứ lúc nào (từ Cài đặt). */
export function openLegalModal(_initial: LegalDocKind = 'terms'): void {
  document.querySelector('.legal-modal-backdrop')?.remove();

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop legal-modal-backdrop';
  backdrop.style.zIndex = '95';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');

  const close = () => {
    window.removeEventListener('keydown', onKey);
    backdrop.remove();
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };

  backdrop.innerHTML = `
    <div class="clay-card modal-card legal-modal-card" style="max-width:680px;width:94vw;max-height:88dvh;display:flex;flex-direction:column;padding:20px;background:#FFFDF8;">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px;">
        <div>
          <h2 style="margin:0;font-size:19px;font-weight:800;color:#1F1B2E;">📜 Điều khoản & Quy định Yubao (Bản ${TERMS_VERSION})</h2>
          <div style="font-size:12px;color:#64748B;margin-top:2px;">Văn bản pháp lý duy nhất · Đơn vị vận hành: Yubao (yubao.online) · nihao@yubao.online</div>
        </div>
        <button type="button" class="btn btn-sm btn-soft" data-close-legal aria-label="Đóng">✕</button>
      </div>
      <div style="overflow-y:auto;padding-right:6px;flex:1;">
        ${renderTermsBodyHtml()}
      </div>
    </div>
  `;

  backdrop.querySelector('[data-close-legal]')?.addEventListener('click', close);
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) close();
  });
  window.addEventListener('keydown', onKey);
  document.body.appendChild(backdrop);
}

/**
 * CỔNG BẮT BUỘC ĐIỀU KHOẢN & QUY ĐỊNH v1.1 (sau đăng nhập / đăng ký xác minh OTP):
 * Không có nút đóng ✕, không tắt bằng Esc hay bấm ra ngoài — phải tích ô xác nhận
 * và bấm "Chấp nhận & Vào Yubao World" thì mới vào game.
 */
export function openMandatoryTermsGate(opts: {
  uid?: string | null;
  idToken?: string | null;
  onAccepted: () => void;
}): void {
  if (document.querySelector('.terms-mandatory-backdrop')) return;

  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop terms-mandatory-backdrop';
  backdrop.style.zIndex = '92';
  backdrop.style.height = '100dvh';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Điều khoản và Quy định Yubao');

  backdrop.innerHTML = `
    <div class="modal-card" style="max-width:680px;width:94vw;max-height:90dvh;display:flex;flex-direction:column;padding:20px;background:#FFFDF8;border:2px solid #E5D7C3;">
      <div style="margin-bottom:10px;">
        <div style="display:inline-block;padding:3px 10px;border-radius:999px;background:#E6FAF7;color:#0E7A64;font-size:11px;font-weight:800;margin-bottom:6px;">
          BƯỚC BẮT BUỘC TRƯỚC KHI VÀO GAME · BẢN ${TERMS_VERSION}
        </div>
        <h2 style="margin:0;font-size:20px;font-weight:800;color:#1F1B2E;">📜 Điều khoản & Quy định Yubao</h2>
        <p style="margin:4px 0 0;font-size:12.5px;color:#64748B;">
          Vui lòng đọc kỹ 11 mục bên dưới và bấm <strong>"Chấp nhận & Vào Yubao World"</strong> để tiếp tục.
        </p>
      </div>

      <div data-terms-scroll style="flex:1;overflow-y:auto;padding:4px 6px 4px 2px;margin-bottom:12px;border-top:1.5px solid #EAE2D7;border-bottom:1.5px solid #EAE2D7;">
        ${renderTermsBodyHtml()}
      </div>

      <label style="display:flex;align-items:flex-start;gap:10px;cursor:pointer;margin-bottom:12px;padding:10px 12px;border-radius:12px;background:#F8FAFC;border:1.5px solid #CBD5E1;font-size:13px;font-weight:700;color:#1F1B2E;">
        <input type="checkbox" data-terms-check style="width:18px;height:18px;margin-top:2px;accent-color:#0D9488;flex-shrink:0;" />
        <span>Tôi đã đọc, hiểu và đồng ý với toàn bộ <strong>Điều khoản & Quy định Yubao (Phiên bản ${TERMS_VERSION})</strong>.</span>
      </label>

      <button type="button" class="btn btn-comm" data-terms-accept disabled style="width:100%;font-size:15px;padding:12px;">
        Chấp nhận & Vào Yubao World
      </button>
    </div>
  `;

  const check = backdrop.querySelector('[data-terms-check]') as HTMLInputElement;
  const acceptBtn = backdrop.querySelector('[data-terms-accept]') as HTMLButtonElement;

  check.addEventListener('change', () => {
    acceptBtn.disabled = !check.checked;
  });

  acceptBtn.addEventListener('click', async () => {
    if (!check.checked) return;
    acceptBtn.disabled = true;
    acceptBtn.textContent = 'Đang ghi nhận xác nhận…';
    markTermsAccepted(opts.uid);
    await recordTermsAcceptanceOnServer(opts.idToken);
    backdrop.remove();
    opts.onAccepted();
  });

  document.body.appendChild(backdrop);
}
