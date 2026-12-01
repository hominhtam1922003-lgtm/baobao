import type { CurriculumMeta, TopicMeta } from '../types/curriculum';

const base = import.meta.env.BASE_URL;

export interface JourneyPlace {
  name: string;
  /** Vị trí ghim trên ảnh bản đồ, theo % chiều rộng/cao của ảnh. */
  x: number;
  y: number;
  /**
   * Slug của ảnh cảnh 3D riêng: file tại public/scenes/<sceneSlug>.webp.
   * Điểm nào chưa có file thì giao diện tự hiện thẻ placeholder trang trí
   * (TUYỆT ĐỐI không crop ảnh bản đồ); chỉ cần thả file đúng slug vào
   * public/scenes/ là ảnh tự hiện, không phải sửa code.
   */
  sceneSlug: string;
  /** Đoạn giới thiệu địa điểm (2–3 câu): danh thắng biểu tượng + liên hệ bài học của ngày. */
  intro: string;
}

export interface JourneyLeg {
  title: string;
  places: JourneyPlace[];
}

/**
 * Hành trình 36 ngày / 8 chặng qua Trung Quốc (Nam → Bắc → Tây, đích Bắc Kinh).
 * Thứ tự địa điểm do bản thiết kế đã duyệt chốt. Vị trí ghim: tính từ KINH/VĨ ĐỘ
 * THẬT của từng nơi (fit tuyến tính lên 10 điểm neo đo trên ảnh), rồi nắn theo
 * hình vẽ để mỗi ghim nằm đúng vùng tỉnh/thành của nó (34 đơn vị cấp tỉnh);
 * ghim 25 nằm trên dải tường thành, cụm Bắc Kinh (24/35/36) lệch tam giác ±1,6%.
 */
export const JOURNEY_LEGS: JourneyLeg[] = [
  {
    title: 'Chặng 1 · Miền Nam',
    places: [
      {
        name: 'Quảng Châu', x: 61.5, y: 74, sceneSlug: 'quang-chau',
        intro: 'Quảng Châu là thủ phủ tỉnh Quảng Đông, nổi tiếng với tháp Canton cao vút bên bờ sông Châu Giang và ẩm thực Quảng Đông trứ danh. Ngày đầu tiên của hành trình, mình sẽ học cách chào hỏi và tạm biệt — để mở lời thật thân thiện với người dân ở thành phố sôi động này.',
      },
      {
        name: 'Thâm Quyến', x: 66, y: 76, sceneSlug: 'tham-quyen',
        intro: 'Thâm Quyến là thành phố công nghệ trẻ trung sát Hồng Kông, nổi bật với tháp Ping An chọc trời và vịnh Thâm Quyến lộng gió. Ở nơi người trẻ từ khắp nơi đổ về lập nghiệp, biết tự giới thiệu bản thân bằng tiếng Trung chính là tấm vé làm quen đầu tiên.',
      },
      {
        name: 'Quế Lâm', x: 57, y: 63, sceneSlug: 'que-lam',
        intro: 'Quế Lâm nức tiếng với những dãy núi đá vôi soi bóng xuống dòng sông Li trong xanh — cảnh sắc được mệnh danh là đẹp bậc nhất thiên hạ. Hôm nay mình học số đếm, tuổi và ngày tháng để hỏi giá vé thuyền và hẹn giờ ngắm cảnh sông Li.',
      },
      {
        name: 'Dương Sóc', x: 60, y: 66, sceneSlug: 'duong-soc',
        intro: 'Dương Sóc là thị trấn nhỏ yên bình bên sông Li, nổi tiếng với núi Moon Hill hình trăng khuyết, những thửa ruộng bậc thang xanh mướt và phố Tây rộn ràng du khách. Chủ đề hôm nay là gia đình và bạn bè — để kể cho những người bạn mới ở đây nghe về gia đình mình.',
      },
      {
        name: 'Nam Ninh', x: 50.3, y: 70.2, sceneSlug: 'nam-ninh',
        intro: 'Nam Ninh được gọi là “thành phố xanh” của Quảng Tây, với tháp Long Tượng trên núi Thanh Tú nhìn xuống dòng sông Ung hiền hòa. Dừng chân ôn lại bốn chủ đề đầu tiên — chào hỏi, giới thiệu, số đếm và gia đình — trước khi hành trình rẽ sang vùng Tây Nam.',
      },
    ],
  },
  {
    title: 'Chặng 2 · Tây Nam',
    places: [
      {
        name: 'Côn Minh', x: 26.5, y: 64.5, sceneSlug: 'con-minh',
        intro: 'Côn Minh là “thành phố mùa xuân” của Vân Nam, mỗi độ tháng năm lại tím ngát hoa phượng tím và có hồ Điền Trì mênh mông gió lộng. Học cách nói thời gian và hẹn gặp để sắp xếp một buổi chiều dạo hồ Điền Trì thật trọn vẹn nhé.',
      },
      {
        name: 'Đại Lý', x: 19.5, y: 57.5, sceneSlug: 'dai-ly',
        intro: 'Đại Lý cổ trấn nằm giữa hồ Nhĩ Hải và dãy Thương Sơn, nổi tiếng với Tam Tháp nghìn năm và những quán trà, quán mì nhỏ xinh của người Bạch. Hôm nay học gọi món, gọi trà sữa và cà phê — để tự tin bước vào bất kỳ quán ăn nào ở cổ trấn.',
      },
      {
        name: 'Lệ Giang', x: 21.5, y: 54, sceneSlug: 'le-giang',
        intro: 'Lệ Giang cổ trấn là di sản thế giới với những con kênh trong vắt, cầu đá và phố cổ rực rỡ đèn lồng dưới chân núi tuyết Ngọc Long. Dạo chợ đêm ở đây mà biết mặc cả bằng tiếng Trung thì mua sắm vui hơn hẳn — đó chính là bài học hôm nay.',
      },
      {
        name: 'Thành Đô', x: 40, y: 61.5, sceneSlug: 'thanh-do',
        intro: 'Thành Đô là quê hương của gấu trúc, nổi tiếng với nhịp sống thong thả, những trà quán đông vui và món lẩu cay nồng Tứ Xuyên. Thành phố rộng với nhiều phố cổ đan xen, nên hôm nay mình học hỏi đường và đi lại để không bị lạc giữa lòng Thành Đô.',
      },
      {
        name: 'Trùng Khánh', x: 44.2, y: 58.2, sceneSlug: 'trung-khanh',
        intro: 'Trùng Khánh là thành phố núi bên bờ sông Dương Tử, nổi tiếng với khu Hồng Nhai Động lung linh về đêm và những chuyến tàu điện chạy xuyên qua tòa nhà. Nghỉ chân ôn lại các chủ đề từ thời gian, ăn uống đến hỏi đường — hành trang vừa học rất hợp với thành phố nhiều tầng bậc này.',
      },
    ],
  },
  {
    title: 'Chặng 3 · Miền Trung',
    places: [
      {
        name: 'Trương Gia Giới', x: 53.6, y: 54.6, sceneSlug: 'truong-gia-gioi',
        intro: 'Trương Gia Giới gây choáng ngợp với hàng nghìn cột đá sa thạch dựng đứng trong sương — nguyên mẫu của những ngọn núi bay trong phim Avatar. Hôm nay học nói về sở thích và thời gian rảnh, để chia sẻ niềm vui leo núi, chụp ảnh cùng bạn đồng hành.',
      },
      {
        name: 'Vũ Hán', x: 61.3, y: 50.8, sceneSlug: 'vu-han',
        intro: 'Vũ Hán là thành phố lớn bên sông Dương Tử, biểu tượng là Hoàng Hạc Lâu và mùa hoa anh đào rực rỡ ở Đại học Vũ Hán. Thời tiết nơi đây đổi thay khá rõ theo mùa, nên bài học về thời tiết và bốn mùa sẽ rất hữu ích cho chuyến đi.',
      },
      {
        name: 'Trường Sa', x: 59.9, y: 57.2, sceneSlug: 'truong-sa',
        intro: 'Trường Sa là thủ phủ Hồ Nam, nổi tiếng với đảo Quất Tử có tượng Mao Trạch Đông thời trẻ và những phố ẩm thực đêm sầm uất bậc nhất Trung Quốc. Hôm nay mình đến với chủ đề trường học và học tập — hợp với không khí trẻ trung, nhiều trường đại học của thành phố này.',
      },
      {
        name: 'Tây An', x: 46, y: 40.5, sceneSlug: 'tay-an',
        intro: 'Tây An là cố đô của nhiều triều đại, nơi có đội quân đất nung của Tần Thủy Hoàng và tường thành cổ còn nguyên vẹn. Từng là điểm khởi đầu của Con đường Tơ lụa, Tây An gợi bao câu chuyện về nghề nghiệp và công việc — đúng chủ đề hôm nay.',
      },
      {
        name: 'Lạc Dương', x: 55.4, y: 40.8, sceneSlug: 'lac-duong',
        intro: 'Lạc Dương là một trong những cố đô lâu đời nhất Trung Quốc, nổi tiếng với hang đá Long Môn và hoa mẫu đơn nở rộ mỗi mùa xuân. Dừng chân ôn lại chặng Miền Trung — từ sở thích, thời tiết đến trường học và công việc — trước khi hành trình tiến về miền Đông.',
      },
    ],
  },
  {
    title: 'Chặng 4 · Miền Đông',
    places: [
      {
        name: 'Hàng Châu', x: 68.5, y: 54, sceneSlug: 'hang-chau',
        intro: 'Hàng Châu được ca ngợi là thiên đường hạ giới với Tây Hồ thơ mộng, những đồi chè Long Tỉnh xanh mướt và chùa Linh Ẩn yên tĩnh. Hôm nay học chủ đề sức khỏe — cách nói khi mệt, đi khám và mua thuốc — để yên tâm tận hưởng chuyến đi dài.',
      },
      {
        name: 'Tô Châu', x: 71.8, y: 43.2, sceneSlug: 'to-chau',
        intro: 'Tô Châu là thành phố của những khu vườn cổ điển tinh xảo và kênh đào êm đềm, được ví như Venice của phương Đông. Ở một nơi nhà vườn đẹp thế này, học cách hỏi thuê nhà và tiện nghi sinh hoạt là bài học rất hợp cảnh.',
      },
      {
        name: 'Thượng Hải', x: 76.5, y: 44.5, sceneSlug: 'thuong-hai',
        intro: 'Thượng Hải là đô thị hiện đại bậc nhất Trung Quốc, với tháp truyền hình Đông Phương Minh Châu và bến Thượng Hải rực rỡ ánh đèn bên sông Hoàng Phố. Cuộc sống ở đây gắn liền với điện thoại và mạng xã hội — đúng chủ đề mình học hôm nay.',
      },
      {
        name: 'Nam Kinh', x: 67.5, y: 42.5, sceneSlug: 'nam-kinh',
        intro: 'Nam Kinh là cố đô bên sông Dương Tử, nổi tiếng với lăng Tôn Trung Sơn, tường thành nhà Minh và hàng cây ngô đồng rợp bóng trên các đại lộ. Từ thành phố lịch sử này, mình học cách mua sắm online và nhận hàng — thói quen phổ biến khắp Trung Quốc ngày nay.',
      },
      {
        name: 'Hoàng Sơn', x: 65.5, y: 49.5, sceneSlug: 'hoang-son',
        intro: 'Hoàng Sơn là dãy núi huyền thoại với những cây thông kỳ lạ mọc trên vách đá và biển mây cuồn cuộn — nguồn cảm hứng bất tận của tranh thủy mặc Trung Hoa. Nghỉ chân giữa mây núi để ôn lại chặng Miền Đông, từ sức khỏe, nhà ở đến mua sắm online.',
      },
    ],
  },
  {
    title: 'Chặng 5 · Miền Bắc',
    places: [
      {
        name: 'Thanh Đảo', x: 80.8, y: 34, sceneSlug: 'thanh-dao',
        intro: 'Thanh Đảo là thành phố biển của Sơn Đông, nổi tiếng với bia Thanh Đảo trứ danh, cầu Trạm Kiều vươn ra biển và những bãi tắm đông vui. Hôm nay học cách kết bạn mới và giữ liên lạc — để những cuộc gặp gỡ bên bờ biển không dừng lại ở một lời chào.',
      },
      {
        name: 'Tế Nam', x: 68.5, y: 38.5, sceneSlug: 'te-nam',
        intro: 'Tế Nam được gọi là “thành phố của những dòng suối” với Báo Đột Tuyền nổi tiếng và hồ Đại Minh trong xanh giữa lòng thành phố. Học cách hẹn gặp và lên kế hoạch đi chơi để rủ bạn mới dạo một vòng quanh hồ Đại Minh nhé.',
      },
      {
        name: 'Thiên Tân', x: 71, y: 34, sceneSlug: 'thien-tan',
        intro: 'Thiên Tân là thành phố cảng gần Bắc Kinh, nổi bật với vòng quay Thiên Tân Nhãn khổng lồ bên sông Hải Hà và những khu phố mang kiến trúc châu Âu cổ. Là quê hương của nghệ thuật tướng thanh lâu đời, Thiên Tân rất hợp với chủ đề phim, nhạc và thần tượng hôm nay.',
      },
      {
        name: 'Bắc Kinh', x: 65, y: 29.5, sceneSlug: 'bac-kinh',
        intro: 'Bắc Kinh là thủ đô nghìn năm của Trung Quốc, nơi có Tử Cấm Thành uy nghiêm và Vạn Lý Trường Thành hùng vĩ không xa trung tâm. Từng đăng cai cả Olympic mùa hè lẫn mùa đông, Bắc Kinh là điểm dừng hoàn hảo cho chủ đề thể thao và vận động.',
      },
      {
        name: 'Vạn Lý Trường Thành', x: 64, y: 8.2, sceneSlug: 'van-ly-truong-thanh',
        intro: 'Vạn Lý Trường Thành là công trình vĩ đại uốn lượn qua những dãy núi phía bắc Trung Quốc suốt hàng nghìn năm lịch sử. Đứng trên bức tường thành này, mình ôn lại toàn bộ chặng Miền Bắc — kết bạn, hẹn gặp, giải trí và thể thao — trước khi đi tiếp lên vùng Đông Bắc.',
      },
    ],
  },
  {
    title: 'Chặng 6 · Đông Bắc',
    places: [
      {
        name: 'Thẩm Dương', x: 79.8, y: 24.2, sceneSlug: 'tham-duong',
        intro: 'Thẩm Dương là thành phố lớn nhất vùng Đông Bắc, nơi có Cố Cung Thẩm Dương — cung điện hoàng gia của triều Thanh trước khi vào Bắc Kinh. Hôm nay học chủ đề du lịch: đặt khách sạn, mua vé và hỏi đường tới các điểm tham quan — kỹ năng dùng ngay tại thành phố này.',
      },
      {
        name: 'Đại Liên', x: 84, y: 31, sceneSlug: 'dai-lien',
        intro: 'Đại Liên là thành phố biển xinh đẹp của Liêu Ninh, nổi tiếng với quảng trường Tinh Hải rộng lớn và những công viên ven biển thoáng đãng. Học về lễ tết và phong tục sẽ giúp mình hiểu thêm cách người dân nơi đây đón những ngày hội bên bờ biển.',
      },
      {
        name: 'Cáp Nhĩ Tân', x: 85.5, y: 15.5, sceneSlug: 'cap-nhi-tan',
        intro: 'Cáp Nhĩ Tân là thành phố băng tuyết của Hắc Long Giang, nổi tiếng khắp thế giới với lễ hội băng đăng mùa đông và nhà thờ Thánh Sophia mái xanh. Giữa cái lạnh phương Bắc, học cách nói về cảm xúc và tính cách sẽ làm câu chuyện thêm ấm áp.',
      },
    ],
  },
  {
    title: 'Chặng 7 · Tây Bắc',
    places: [
      {
        name: 'Hô Hòa Hạo Đặc', x: 53.5, y: 28.8, sceneSlug: 'ho-hoa-hao-dac',
        intro: 'Hô Hòa Hạo Đặc là thủ phủ Nội Mông, cửa ngõ ra thảo nguyên xanh ngút ngàn với những chiếc lều du mục trắng và đàn ngựa thong dong. Hôm nay học cách kể lại chuyện đã qua — để ghi lại những ngày rong ruổi trên thảo nguyên bằng tiếng Trung.',
      },
      {
        name: 'Ngân Xuyên', x: 41.4, y: 31.1, sceneSlug: 'ngan-xuyen',
        intro: 'Ngân Xuyên là thủ phủ Ninh Hạ bên bờ sông Hoàng Hà, nổi tiếng với lăng Tây Hạ Vương và những cồn cát sa mạc không xa thành phố. Học cách bày tỏ ý kiến, đồng ý hay phản đối một cách lịch sự — kỹ năng cần cho mọi cuộc trò chuyện sâu hơn.',
      },
      {
        name: 'Lan Châu', x: 36.5, y: 38.2, sceneSlug: 'lan-chau',
        intro: 'Lan Châu là thành phố lớn duy nhất mà sông Hoàng Hà chảy xuyên qua trung tâm, nổi tiếng với cầu Trung Sơn trăm tuổi và món mì bò Lan Châu trứ danh. Bên dòng sông mẹ của Trung Hoa, mình học nói về dự định và ước mơ tương lai.',
      },
      {
        name: 'Đôn Hoàng', x: 11, y: 16, sceneSlug: 'don-hoang',
        intro: 'Đôn Hoàng là ốc đảo huyền thoại trên Con đường Tơ lụa, nơi có hang Mạc Cao với hàng nghìn bức bích họa Phật giáo và núi cát Minh Sa ôm lấy hồ Nguyệt Nha. Dừng chân giữa sa mạc để ôn lại chặng Tây Bắc — kể chuyện, bày tỏ ý kiến và ước mơ — trước chặng cuối về đích.',
      },
    ],
  },
  {
    title: 'Chặng 8 · Về đích',
    places: [
      {
        name: 'Tây Ninh', x: 31.6, y: 34.9, sceneSlug: 'tay-ninh',
        intro: 'Tây Ninh là thủ phủ Thanh Hải, cửa ngõ lên cao nguyên Thanh Tạng và hồ Thanh Hải — hồ nước mặn lớn nhất Trung Quốc. Ở điểm bắt đầu của tuyến đường sắt lên Tây Tạng, mình học chủ đề công nghệ và AI trong đời sống hiện đại.',
      },
      {
        name: 'Lhasa', x: 15.5, y: 30.5, sceneSlug: 'lhasa',
        intro: 'Lhasa là thành phố linh thiêng trên nóc nhà thế giới, nơi có cung điện Potala trắng đỏ uy nghi và chùa Đại Chiêu tấp nập người hành hương. Ở chặng đường cao và xa nhất hành trình, học cách nhờ giúp đỡ và xử lý tình huống khẩn cấp là bài học thiết thực nhất.',
      },
      {
        name: 'Bắc Kinh ôn tập', x: 63.6, y: 31.3, sceneSlug: 'bac-kinh',
        intro: 'Trở lại Bắc Kinh — nơi có Tử Cấm Thành và Vạn Lý Trường Thành — để khép lại vòng hành trình khắp Trung Quốc. Đây là ngày ôn tập toàn bộ 28 chủ đề đã học, từ lời chào đầu tiên ở Quảng Châu đến những tình huống khó ở Lhasa.',
      },
      {
        name: 'Bắc Kinh hoàn thành', x: 66.4, y: 31.3, sceneSlug: 'bac-kinh',
        intro: 'Bắc Kinh — điểm đích của hành trình 36 ngày, với Tử Cấm Thành và Vạn Lý Trường Thành chứng kiến cả chặng đường đã qua: 36 địa điểm, 28 chủ đề tiếng Trung và biết bao câu chuyện. Hôm nay là ngày hoàn thành — ôn lại lần cuối và sẵn sàng dùng tiếng Trung trong những chuyến đi thật sắp tới!',
      },
    ],
  },
];

/**
 * Số nút ÔN TẬP ở cuối mỗi chặng; các nút còn lại trong chặng là nút chủ đề.
 * Tổng: 28 nút chủ đề (gắn 28 chủ đề thật theo thứ tự) + 8 nút ôn tập = 36 ngày.
 * Chặng 6 chỉ có 3 địa điểm nên không có nút ôn tập riêng; ôn tập của chặng 6
 * nằm ở nút ôn tập đầu Chặng 7 (bao quát mọi chủ đề đã học tới đó).
 */
const LEG_REVIEW_COUNT = [1, 1, 1, 1, 1, 0, 1, 2];

export interface JourneyNode {
  day: number;
  legIndex: number;
  legTitle: string;
  place: JourneyPlace;
  kind: 'topic' | 'review';
  /** Chủ đề được gắn (chỉ với kind = 'topic'). */
  topic?: TopicMeta;
  /** Chủ đề cuối cùng đã học tới trước nút này (dùng cho nút ôn tập). */
  uptoTopic?: TopicMeta;
}

export function buildJourney(curriculum: CurriculumMeta): JourneyNode[] {
  const topics = curriculum.stages.flatMap((s) => s.topics);
  const nodes: JourneyNode[] = [];
  let topicIdx = 0;
  let day = 0;
  let lastTopic: TopicMeta | undefined;

  JOURNEY_LEGS.forEach((leg, legIndex) => {
    const reviewCount = LEG_REVIEW_COUNT[legIndex] ?? 0;
    const topicCount = leg.places.length - reviewCount;
    leg.places.forEach((place, placeIdx) => {
      day += 1;
      const topic = placeIdx < topicCount ? topics[topicIdx] : undefined;
      if (topic) {
        topicIdx += 1;
        lastTopic = topic;
        nodes.push({ day, legIndex, legTitle: leg.title, place, kind: 'topic', topic, uptoTopic: topic });
      } else {
        nodes.push({ day, legIndex, legTitle: leg.title, place, kind: 'review', uptoTopic: lastTopic });
      }
    });
  });

  return nodes;
}

export function isTopicComplete(topic: TopicMeta, completed: Set<string>): boolean {
  return topic.lessonIds.length > 0 && topic.lessonIds.every((id) => completed.has(id));
}

/** Tập id các chủ đề đã hoàn thành toàn bộ kỹ năng. */
export function completedTopicIds(curriculum: CurriculumMeta, completed: Set<string>): Set<number> {
  const done = new Set<number>();
  for (const stage of curriculum.stages) {
    for (const topic of stage.topics) {
      if (isTopicComplete(topic, completed)) done.add(topic.id);
    }
  }
  return done;
}

/** Nút ôn tập coi là "đã qua" khi mọi chủ đề tính tới uptoTopic đều hoàn thành. */
export function isReviewNodeDone(node: JourneyNode, doneTopicIds: Set<number>): boolean {
  if (!node.uptoTopic) return false;
  for (let id = 1; id <= node.uptoTopic.id; id += 1) {
    if (!doneTopicIds.has(id)) return false;
  }
  return true;
}

export function isNodeDone(node: JourneyNode, completed: Set<string>, doneTopicIds: Set<number>): boolean {
  if (node.kind === 'topic') return node.topic ? isTopicComplete(node.topic, completed) : false;
  return isReviewNodeDone(node, doneTopicIds);
}

/** Ngày hiện tại = nút chủ đề đầu tiên chưa hoàn thành; xong hết thì là ngày 36. */
export function currentNode(nodes: JourneyNode[], completed: Set<string>): JourneyNode {
  const next = nodes.find((n) => n.kind === 'topic' && n.topic && !isTopicComplete(n.topic, completed));
  return next ?? nodes[nodes.length - 1];
}

/** Đường dẫn ảnh cảnh 3D riêng của một địa điểm (file có thể chưa tồn tại). */
export function sceneUrl(place: JourneyPlace): string {
  return `${base}scenes/${place.sceneSlug}.webp`;
}

/** Bản thu nhỏ 256px của ảnh cảnh — dùng cho ô nhỏ (dòng ngày, popup ghim)
 * để khỏi tải/giải nén bản 1440×960. File sinh bằng tools/make_thumbs.py;
 * địa điểm chưa có ảnh gốc thì bản thu nhỏ cũng không có → placeholder lo. */
export function sceneThumbUrl(place: JourneyPlace): string {
  return `${base}scenes/thumbs/${place.sceneSlug}.webp`;
}

/** Câu giới thiệu đầu tiên của địa điểm, cắt gọn cho popup xem trước trên bản đồ. */
export function placeIntroShort(place: JourneyPlace): string {
  const end = place.intro.indexOf('. ');
  const first = end > 0 ? place.intro.slice(0, end + 1) : place.intro;
  return first.length > 120 ? `${first.slice(0, 117).trimEnd()}…` : first;
}

export const MAP_IMAGE_URL = `${base}map/china-map.webp?v=5`;
