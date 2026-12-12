import type { CategoryDefinition, MiniGameMeta } from "../shell/types";

export const CATEGORIES: CategoryDefinition[] = [
  {
    "id": "memory",
    "title": "Trí nhớ và học tập"
  },
  {
    "id": "attention",
    "title": "Chú ý và tri giác"
  },
  {
    "id": "speed",
    "title": "Tốc độ xử lý và phản xạ"
  },
  {
    "id": "executive",
    "title": "Điều hành, ức chế và linh hoạt"
  },
  {
    "id": "logic",
    "title": "Logic và suy luận"
  },
  {
    "id": "math",
    "title": "Toán, ước lượng và xác suất"
  },
  {
    "id": "language",
    "title": "Ngôn ngữ và vốn từ"
  },
  {
    "id": "spatial",
    "title": "Hình học và không gian 2D/3D"
  },
  {
    "id": "illusion",
    "title": "Ảo ảnh thị giác và phối cảnh"
  },
  {
    "id": "audio",
    "title": "Âm thanh, âm nhạc và nhịp điệu"
  },
  {
    "id": "motor",
    "title": "Vận động, phối hợp và nhiệm vụ kép"
  },
  {
    "id": "creative-social",
    "title": "Sáng tạo, xã hội và kiến thức ứng dụng"
  }
];

export const CATALOG: MiniGameMeta[] = [
  {
    "id": "memory-matrix",
    "number": 1,
    "title": "Memory Matrix",
    "category": "memory",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Nhớ vị trí ô sáng rồi chọn lại",
    "durationSec": 90
  },
  {
    "id": "corsi-blocks",
    "number": 2,
    "title": "Corsi Blocks",
    "category": "memory",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Lặp lại thứ tự các khối sáng",
    "durationSec": 90
  },
  {
    "id": "simon-sequence",
    "number": 3,
    "title": "Simon Sequence",
    "category": "memory",
    "renderer": "audio",
    "form": "2D + âm thanh",
    "instructions": "Lặp lại chuỗi màu/âm thanh",
    "durationSec": 90
  },
  {
    "id": "visual-n-back",
    "number": 4,
    "title": "Visual N-back",
    "category": "memory",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Báo khi hình/vị trí trùng với N lượt trước",
    "durationSec": 90
  },
  {
    "id": "dual-n-back",
    "number": 5,
    "title": "Dual N-back",
    "category": "memory",
    "renderer": "audio",
    "form": "2D + âm thanh",
    "instructions": "Theo dõi đồng thời vị trí hình và chữ/âm đọc",
    "durationSec": 90
  },
  {
    "id": "digit-span",
    "number": 6,
    "title": "Digit Span",
    "category": "memory",
    "renderer": "audio",
    "form": "Chữ/âm thanh",
    "instructions": "Nhớ dãy số xuôi hoặc ngược",
    "durationSec": 90
  },
  {
    "id": "facename",
    "number": 7,
    "title": "Face–Name",
    "category": "memory",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Ghép khuôn mặt minh họa với tên",
    "durationSec": 90
  },
  {
    "id": "object-location",
    "number": 8,
    "title": "Object Location",
    "category": "memory",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Nhớ vị trí đồ vật trong phòng/bàn",
    "durationSec": 90
  },
  {
    "id": "path-memory",
    "number": 9,
    "title": "Path Memory",
    "category": "memory",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Nhớ và đi lại đường trong mê cung",
    "durationSec": 90
  },
  {
    "id": "delayed-list",
    "number": 10,
    "title": "Delayed List",
    "category": "memory",
    "renderer": "dom",
    "form": "Chữ/hình",
    "instructions": "Nhớ danh sách mua sắm sau một nhiệm vụ chen giữa",
    "durationSec": 90
  },
  {
    "id": "prospective-memory",
    "number": 11,
    "title": "Prospective Memory",
    "category": "memory",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Đang làm việc khác, gặp tín hiệu hẹn trước thì thực hiện hành động",
    "durationSec": 90
  },
  {
    "id": "associative-pairs",
    "number": 12,
    "title": "Associative Pairs",
    "category": "memory",
    "renderer": "canvas2d",
    "form": "2D/chữ",
    "instructions": "Học các cặp hình–từ, màu–số hoặc vật–âm thanh",
    "durationSec": 90
  },
  {
    "id": "visual-search",
    "number": 13,
    "title": "Visual Search",
    "category": "attention",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Tìm vật đích giữa nhiều vật khác",
    "durationSec": 90
  },
  {
    "id": "odd-one-out",
    "number": 14,
    "title": "Odd One Out",
    "category": "attention",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Tìm vật khác biệt duy nhất",
    "durationSec": 90
  },
  {
    "id": "schulte-grid",
    "number": 15,
    "title": "Schulte Grid",
    "category": "attention",
    "renderer": "canvas2d",
    "form": "2D/chữ",
    "instructions": "Chạm số/chữ theo thứ tự trong lưới xáo trộn",
    "durationSec": 90
  },
  {
    "id": "flanker",
    "number": 16,
    "title": "Flanker",
    "category": "attention",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Chọn hướng vật ở giữa, bỏ qua vật hai bên",
    "durationSec": 90
  },
  {
    "id": "change-blindness",
    "number": 17,
    "title": "Change Blindness",
    "category": "attention",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Tìm chi tiết thay đổi giữa hai cảnh",
    "durationSec": 90
  },
  {
    "id": "multiple-object-tracking",
    "number": 18,
    "title": "Multiple Object Tracking",
    "category": "attention",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Theo dõi các vật đích khi tất cả cùng chuyển động",
    "durationSec": 90
  },
  {
    "id": "divided-attention",
    "number": 19,
    "title": "Divided Attention",
    "category": "attention",
    "renderer": "audio",
    "form": "2D + âm thanh",
    "instructions": "Xử lý đồng thời hai luồng tín hiệu",
    "durationSec": 90
  },
  {
    "id": "sustained-signal",
    "number": 20,
    "title": "Sustained Signal",
    "category": "attention",
    "renderer": "audio",
    "form": "2D/âm thanh",
    "instructions": "Canh tín hiệu hiếm trong thời gian dài",
    "durationSec": 90
  },
  {
    "id": "peripheral-vision",
    "number": 21,
    "title": "Peripheral Vision",
    "category": "attention",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Nhìn điểm giữa và nhận diện vật ở rìa màn hình",
    "durationSec": 90
  },
  {
    "id": "fragmented-figure",
    "number": 22,
    "title": "Fragmented Figure",
    "category": "attention",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Nhận diện vật từ các mảnh hình bị che/xóa dần",
    "durationSec": 90
  },
  {
    "id": "figureground",
    "number": 23,
    "title": "Figure–Ground",
    "category": "attention",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Tách hình chính khỏi nền rối",
    "durationSec": 90
  },
  {
    "id": "conjunction-search",
    "number": 24,
    "title": "Conjunction Search",
    "category": "attention",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Tìm vật đúng cả màu, hình và hướng",
    "durationSec": 90
  },
  {
    "id": "simple-reaction",
    "number": 25,
    "title": "Simple Reaction",
    "category": "speed",
    "renderer": "audio",
    "form": "2D/âm thanh",
    "instructions": "Phản ứng ngay khi tín hiệu xuất hiện",
    "durationSec": 90
  },
  {
    "id": "choice-reaction",
    "number": 26,
    "title": "Choice Reaction",
    "category": "speed",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Chọn đúng nút theo tín hiệu",
    "durationSec": 90
  },
  {
    "id": "symboldigit",
    "number": 27,
    "title": "Symbol–Digit",
    "category": "speed",
    "renderer": "canvas2d",
    "form": "2D/chữ",
    "instructions": "Ghép ký hiệu với số theo bảng mã",
    "durationSec": 90
  },
  {
    "id": "same-or-different",
    "number": 28,
    "title": "Same or Different",
    "category": "speed",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Quyết định nhanh hai vật giống hay khác",
    "durationSec": 90
  },
  {
    "id": "rapid-naming",
    "number": 29,
    "title": "Rapid Naming",
    "category": "speed",
    "renderer": "dom",
    "form": "Chữ/hình",
    "instructions": "Gọi/chọn tên màu, vật, số thật nhanh",
    "durationSec": 90
  },
  {
    "id": "target-tapping",
    "number": 30,
    "title": "Target Tapping",
    "category": "speed",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Chạm đích xuất hiện ở vị trí ngẫu nhiên",
    "durationSec": 90
  },
  {
    "id": "meteor-sorting",
    "number": 31,
    "title": "Meteor Sorting",
    "category": "speed",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Phân loại vật rơi theo luật trước khi chạm đáy",
    "durationSec": 90
  },
  {
    "id": "typing-sprint",
    "number": 32,
    "title": "Typing Sprint",
    "category": "speed",
    "renderer": "dom",
    "form": "Chữ/bàn phím",
    "instructions": "Gõ đúng từ/câu trong thời gian ngắn",
    "durationSec": 90
  },
  {
    "id": "number-comparison",
    "number": 33,
    "title": "Number Comparison",
    "category": "speed",
    "renderer": "dom",
    "form": "Chữ/số",
    "instructions": "Chọn số lớn/nhỏ hơn thật nhanh",
    "durationSec": 90
  },
  {
    "id": "pattern-match-sprint",
    "number": 34,
    "title": "Pattern Match Sprint",
    "category": "speed",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Tìm cặp mẫu giống nhau trong thời gian ngắn",
    "durationSec": 90
  },
  {
    "id": "auditory-reaction",
    "number": 35,
    "title": "Auditory Reaction",
    "category": "speed",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Phản ứng với âm đích, bỏ qua âm khác",
    "durationSec": 90
  },
  {
    "id": "anticipation-timing",
    "number": 36,
    "title": "Anticipation Timing",
    "category": "speed",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Dừng vật chuyển động đúng thời điểm/vị trí",
    "durationSec": 90
  },
  {
    "id": "stroop",
    "number": 37,
    "title": "Stroop",
    "category": "executive",
    "renderer": "dom",
    "form": "Chữ/màu",
    "instructions": "Chọn màu mực, không đọc nội dung chữ",
    "durationSec": 90
  },
  {
    "id": "go-no-go",
    "number": 38,
    "title": "Go / No-Go",
    "category": "executive",
    "renderer": "audio",
    "form": "2D/âm thanh",
    "instructions": "Phản ứng với tín hiệu đúng, kìm lại với tín hiệu cấm",
    "durationSec": 90
  },
  {
    "id": "rule-switching",
    "number": 39,
    "title": "Rule Switching",
    "category": "executive",
    "renderer": "canvas2d",
    "form": "2D/chữ",
    "instructions": "Phân loại theo màu/hình/số, luật đổi bất ngờ",
    "durationSec": 90
  },
  {
    "id": "card-sorting",
    "number": 40,
    "title": "Card Sorting",
    "category": "executive",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Tự suy ra luật xếp thẻ từ phản hồi đúng/sai",
    "durationSec": 90
  },
  {
    "id": "tower-of-hanoi",
    "number": 41,
    "title": "Tower of Hanoi",
    "category": "executive",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Chuyển tháp đĩa theo luật ít bước nhất",
    "durationSec": 90
  },
  {
    "id": "tower-of-london",
    "number": 42,
    "title": "Tower of London",
    "category": "executive",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Đưa các quả cầu tới cấu hình đích",
    "durationSec": 90
  },
  {
    "id": "water-sort",
    "number": 43,
    "title": "Water Sort",
    "category": "executive",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Rót chất lỏng để tách màu theo ống",
    "durationSec": 90
  },
  {
    "id": "route-planning",
    "number": 44,
    "title": "Route Planning",
    "category": "executive",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Lập tuyến qua nhiều điểm với ràng buộc",
    "durationSec": 90
  },
  {
    "id": "reverse-instruction",
    "number": 45,
    "title": "Reverse Instruction",
    "category": "executive",
    "renderer": "canvas2d",
    "form": "2D/cảm ứng",
    "instructions": "Làm ngược mệnh lệnh hiển thị/nghe được",
    "durationSec": 90
  },
  {
    "id": "task-interleaving",
    "number": 46,
    "title": "Task Interleaving",
    "category": "executive",
    "renderer": "canvas2d",
    "form": "2D/chữ",
    "instructions": "Xen kẽ hai nhiệm vụ và nhớ mình đang ở bước nào",
    "durationSec": 90
  },
  {
    "id": "error-monitoring",
    "number": 47,
    "title": "Error Monitoring",
    "category": "executive",
    "renderer": "canvas2d",
    "form": "2D/chữ",
    "instructions": "Phát hiện lỗi trong chuỗi thao tác/kết quả",
    "durationSec": 90
  },
  {
    "id": "running-memory-update",
    "number": 48,
    "title": "Running Memory Update",
    "category": "executive",
    "renderer": "dom",
    "form": "Chữ/hình",
    "instructions": "Luôn nhớ 3 mục mới nhất trong luồng liên tục",
    "durationSec": 90
  },
  {
    "id": "matrix-pattern",
    "number": 49,
    "title": "Matrix Pattern",
    "category": "logic",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Chọn mảnh hoàn thiện ma trận quy luật",
    "durationSec": 90
  },
  {
    "id": "sequence-next",
    "number": 50,
    "title": "Sequence Next",
    "category": "logic",
    "renderer": "dom",
    "form": "Số/hình/chữ",
    "instructions": "Tìm phần tử tiếp theo của dãy",
    "durationSec": 90
  },
  {
    "id": "analogy",
    "number": 51,
    "title": "Analogy",
    "category": "logic",
    "renderer": "dom",
    "form": "Chữ/hình",
    "instructions": "A liên hệ B như C liên hệ lựa chọn nào",
    "durationSec": 90
  },
  {
    "id": "syllogism",
    "number": 52,
    "title": "Syllogism",
    "category": "logic",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Kết luận nào chắc chắn suy ra từ tiền đề",
    "durationSec": 90
  },
  {
    "id": "logic-grid",
    "number": 53,
    "title": "Logic Grid",
    "category": "logic",
    "renderer": "dom",
    "form": "Chữ/bảng",
    "instructions": "Dùng manh mối loại trừ để ghép người–vật–nơi",
    "durationSec": 90
  },
  {
    "id": "code-breaker",
    "number": 54,
    "title": "Code Breaker",
    "category": "logic",
    "renderer": "canvas2d",
    "form": "2D/số",
    "instructions": "Đoán mã từ phản hồi đúng vị trí/đúng ký tự",
    "durationSec": 90
  },
  {
    "id": "venn-sorting",
    "number": 55,
    "title": "Venn Sorting",
    "category": "logic",
    "renderer": "canvas2d",
    "form": "2D/chữ",
    "instructions": "Đặt vật vào vùng giao/hợp của các tập hợp",
    "durationSec": 90
  },
  {
    "id": "cause-and-effect",
    "number": 56,
    "title": "Cause and Effect",
    "category": "logic",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Dự đoán kết quả của hệ bánh răng, đòn bẩy, mạch",
    "durationSec": 90
  },
  {
    "id": "binary-puzzle",
    "number": 57,
    "title": "Binary Puzzle",
    "category": "logic",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Điền 0/1 theo ràng buộc hàng/cột",
    "durationSec": 90
  },
  {
    "id": "nonogram",
    "number": 58,
    "title": "Nonogram",
    "category": "logic",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Tô ô theo số gợi ý để lộ hình",
    "durationSec": 90
  },
  {
    "id": "logic-circuit",
    "number": 59,
    "title": "Logic Circuit",
    "category": "logic",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Nối cổng AND/OR/NOT/XOR để đạt đầu ra",
    "durationSec": 90
  },
  {
    "id": "sokoban-planning",
    "number": 60,
    "title": "Sokoban Planning",
    "category": "logic",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Đẩy hộp tới đích mà không tự khóa đường",
    "durationSec": 90
  },
  {
    "id": "mental-arithmetic",
    "number": 61,
    "title": "Mental Arithmetic",
    "category": "math",
    "renderer": "dom",
    "form": "Số/chữ",
    "instructions": "Tính nhẩm cộng, trừ, nhân, chia",
    "durationSec": 90
  },
  {
    "id": "missing-operator",
    "number": 62,
    "title": "Missing Operator",
    "category": "math",
    "renderer": "dom",
    "form": "Số",
    "instructions": "Điền phép toán/số còn thiếu",
    "durationSec": 90
  },
  {
    "id": "number-line",
    "number": 63,
    "title": "Number Line",
    "category": "math",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Đặt số lên trục số",
    "durationSec": 90
  },
  {
    "id": "numerosity-estimation",
    "number": 64,
    "title": "Numerosity Estimation",
    "category": "math",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Ước lượng nhóm nào nhiều chấm hơn",
    "durationSec": 90
  },
  {
    "id": "fraction-visual",
    "number": 65,
    "title": "Fraction Visual",
    "category": "math",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "So sánh/gộp phần của hình hoặc khối",
    "durationSec": 90
  },
  {
    "id": "money-and-percent",
    "number": 66,
    "title": "Money and Percent",
    "category": "math",
    "renderer": "dom",
    "form": "Chữ/số",
    "instructions": "Tính giảm giá, tiền thừa, lãi đơn giản",
    "durationSec": 90
  },
  {
    "id": "angle-estimation",
    "number": 67,
    "title": "Angle Estimation",
    "category": "math",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Ước lượng hoặc dựng góc theo yêu cầu",
    "durationSec": 90
  },
  {
    "id": "number-sequence",
    "number": 68,
    "title": "Number Sequence",
    "category": "math",
    "renderer": "dom",
    "form": "Số",
    "instructions": "Tìm quy luật số học/hình học",
    "durationSec": 90
  },
  {
    "id": "prime-or-composite",
    "number": 69,
    "title": "Prime or Composite",
    "category": "math",
    "renderer": "dom",
    "form": "Số",
    "instructions": "Phân loại số nguyên tố/hợp số",
    "durationSec": 90
  },
  {
    "id": "balance-algebra",
    "number": 70,
    "title": "Balance Algebra",
    "category": "math",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Suy ra khối lượng ẩn từ cân thăng bằng",
    "durationSec": 90
  },
  {
    "id": "probability-choice",
    "number": 71,
    "title": "Probability Choice",
    "category": "math",
    "renderer": "canvas2d",
    "form": "2D/số",
    "instructions": "Chọn hộp/xúc xắc có cơ hội thắng cao hơn",
    "durationSec": 90
  },
  {
    "id": "fermi-estimation",
    "number": 72,
    "title": "Fermi Estimation",
    "category": "math",
    "renderer": "dom",
    "form": "Chữ/số",
    "instructions": "Ước lượng đại lượng lớn bằng giả định từng bước",
    "durationSec": 90
  },
  {
    "id": "anagram",
    "number": 73,
    "title": "Anagram",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Sắp xếp lại chữ thành từ đúng",
    "durationSec": 90
  },
  {
    "id": "word-ladder",
    "number": 74,
    "title": "Word Ladder",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Đổi từng chữ để biến từ đầu thành từ đích",
    "durationSec": 90
  },
  {
    "id": "category-fluency",
    "number": 75,
    "title": "Category Fluency",
    "category": "language",
    "renderer": "audio",
    "form": "Chữ/âm thanh",
    "instructions": "Kể nhiều vật thuộc một nhóm trong thời gian ngắn",
    "durationSec": 90
  },
  {
    "id": "letter-fluency",
    "number": 76,
    "title": "Letter Fluency",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Tìm từ bắt đầu/kết thúc bằng chữ cho trước",
    "durationSec": 90
  },
  {
    "id": "synonym-antonym",
    "number": 77,
    "title": "Synonym / Antonym",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Chọn từ đồng nghĩa/trái nghĩa",
    "durationSec": 90
  },
  {
    "id": "odd-word-out",
    "number": 78,
    "title": "Odd Word Out",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Tìm từ không thuộc nhóm và giải thích quan hệ",
    "durationSec": 90
  },
  {
    "id": "sentence-completion",
    "number": 79,
    "title": "Sentence Completion",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Chọn từ/cụm từ hoàn thiện câu",
    "durationSec": 90
  },
  {
    "id": "speed-reading-check",
    "number": 80,
    "title": "Speed Reading Check",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Đọc đoạn ngắn rồi trả lời chi tiết/ý chính",
    "durationSec": 90
  },
  {
    "id": "spelling-error-hunt",
    "number": 81,
    "title": "Spelling Error Hunt",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Tìm lỗi chính tả/dấu câu",
    "durationSec": 90
  },
  {
    "id": "definition-match",
    "number": 82,
    "title": "Definition Match",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Ghép từ với định nghĩa",
    "durationSec": 90
  },
  {
    "id": "idiom-and-proverb",
    "number": 83,
    "title": "Idiom and Proverb",
    "category": "language",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Chọn nghĩa bóng hoặc hoàn thiện thành ngữ",
    "durationSec": 90
  },
  {
    "id": "foreign-vocabulary",
    "number": 84,
    "title": "Foreign Vocabulary",
    "category": "language",
    "renderer": "audio",
    "form": "Chữ/âm thanh",
    "instructions": "Ghép từ ngoại ngữ với nghĩa/hình/âm",
    "durationSec": 90
  },
  {
    "id": "mental-rotation-2d",
    "number": 85,
    "title": "Mental Rotation 2D",
    "category": "spatial",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Hai hình có phải cùng một hình sau khi xoay/lật",
    "durationSec": 90
  },
  {
    "id": "mental-rotation-3d",
    "number": 86,
    "title": "Mental Rotation 3D",
    "category": "spatial",
    "renderer": "three",
    "form": "3D",
    "instructions": "So sánh hai khối ở hướng khác nhau",
    "durationSec": 90
  },
  {
    "id": "cube-net-folding",
    "number": 87,
    "title": "Cube Net Folding",
    "category": "spatial",
    "renderer": "mixed",
    "form": "2D → 3D",
    "instructions": "Chọn hình trải phẳng gấp thành khối đích",
    "durationSec": 90
  },
  {
    "id": "cross-section",
    "number": 88,
    "title": "Cross-section",
    "category": "spatial",
    "renderer": "three",
    "form": "3D",
    "instructions": "Đoán hình mặt cắt khi cắt khối",
    "durationSec": 90
  },
  {
    "id": "orthographic-projection",
    "number": 89,
    "title": "Orthographic Projection",
    "category": "spatial",
    "renderer": "mixed",
    "form": "3D → 2D",
    "instructions": "Chọn hình chiếu đứng, bằng hoặc cạnh",
    "durationSec": 90
  },
  {
    "id": "mirror-and-symmetry",
    "number": 90,
    "title": "Mirror and Symmetry",
    "category": "spatial",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Tìm ảnh gương hoặc mặt phẳng đối xứng",
    "durationSec": 90
  },
  {
    "id": "block-counting",
    "number": 91,
    "title": "Block Counting",
    "category": "spatial",
    "renderer": "three",
    "form": "3D",
    "instructions": "Đếm khối lập phương kể cả khối bị che",
    "durationSec": 90
  },
  {
    "id": "tangram",
    "number": 92,
    "title": "Tangram",
    "category": "spatial",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Ghép các mảnh thành hình đích",
    "durationSec": 90
  },
  {
    "id": "pentomino-packing",
    "number": 93,
    "title": "Pentomino Packing",
    "category": "spatial",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Xếp các mảnh 5 ô lấp đầy khung",
    "durationSec": 90
  },
  {
    "id": "paper-folding-punch",
    "number": 94,
    "title": "Paper Folding Punch",
    "category": "spatial",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Đoán vị trí lỗ sau khi gấp và đục giấy",
    "durationSec": 90
  },
  {
    "id": "maze-navigation",
    "number": 95,
    "title": "Maze Navigation",
    "category": "spatial",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Tìm đường, nhớ ngã rẽ, tránh đường cụt",
    "durationSec": 90
  },
  {
    "id": "map-orientation",
    "number": 96,
    "title": "Map Orientation",
    "category": "spatial",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Đọc bản đồ, la bàn và định hướng trong cảnh",
    "durationSec": 90
  },
  {
    "id": "impossible-bridge",
    "number": 97,
    "title": "Impossible Bridge",
    "category": "illusion",
    "renderer": "three",
    "form": "3D",
    "instructions": "Xoay camera để hai đầu cầu thẳng hàng và mở đường",
    "durationSec": 90
  },
  {
    "id": "forced-perspective",
    "number": 98,
    "title": "Forced Perspective",
    "category": "illusion",
    "renderer": "three",
    "form": "3D",
    "instructions": "Đặt vật gần/xa để chúng trông bằng nhau hoặc khớp hình",
    "durationSec": 90
  },
  {
    "id": "ames-room",
    "number": 99,
    "title": "Ames Room",
    "category": "illusion",
    "renderer": "three",
    "form": "3D",
    "instructions": "Đoán kích thước thật của vật trong phòng méo",
    "durationSec": 90
  },
  {
    "id": "size-constancy",
    "number": 100,
    "title": "Size Constancy",
    "category": "illusion",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Chọn vật thật sự lớn hơn bất chấp phối cảnh",
    "durationSec": 90
  },
  {
    "id": "color-constancy",
    "number": 101,
    "title": "Color Constancy",
    "category": "illusion",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Hai vùng có cùng màu thật hay không",
    "durationSec": 90
  },
  {
    "id": "checker-shadow",
    "number": 102,
    "title": "Checker Shadow",
    "category": "illusion",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "So sánh độ sáng hai ô trong vùng bóng",
    "durationSec": 90
  },
  {
    "id": "motion-illusion",
    "number": 103,
    "title": "Motion Illusion",
    "category": "illusion",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Hình tĩnh trông chuyển động; tìm phần thật sự động",
    "durationSec": 90
  },
  {
    "id": "ambiguous-figure",
    "number": 104,
    "title": "Ambiguous Figure",
    "category": "illusion",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Nhận ra hai cách hiểu của cùng một cấu trúc",
    "durationSec": 90
  },
  {
    "id": "penrose-stairs",
    "number": 105,
    "title": "Penrose Stairs",
    "category": "illusion",
    "renderer": "three",
    "form": "3D",
    "instructions": "Tìm điểm nối bất khả thi hoặc đi vòng cầu thang",
    "durationSec": 90
  },
  {
    "id": "length-illusions",
    "number": 106,
    "title": "Length Illusions",
    "category": "illusion",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "So sánh độ dài trong Müller-Lyer, Ponzo, Poggendorff",
    "durationSec": 90
  },
  {
    "id": "afterimage",
    "number": 107,
    "title": "Afterimage",
    "category": "illusion",
    "renderer": "canvas2d",
    "form": "2D",
    "instructions": "Nhìn hình màu rồi nhận diện hình dư trên nền trắng",
    "durationSec": 90
  },
  {
    "id": "tilted-gravity-room",
    "number": 108,
    "title": "Tilted Gravity Room",
    "category": "illusion",
    "renderer": "three",
    "form": "3D",
    "instructions": "Dự đoán vật rơi/lăn trong phòng nghiêng và camera nghiêng",
    "durationSec": 90
  },
  {
    "id": "pitch-comparison",
    "number": 109,
    "title": "Pitch Comparison",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Âm nào cao/thấp hơn",
    "durationSec": 90
  },
  {
    "id": "interval-recognition",
    "number": 110,
    "title": "Interval Recognition",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Nhận diện quãng nhạc giữa hai nốt",
    "durationSec": 90
  },
  {
    "id": "rhythm-repeat",
    "number": 111,
    "title": "Rhythm Repeat",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh/cảm ứng",
    "instructions": "Gõ lại mẫu nhịp",
    "durationSec": 90
  },
  {
    "id": "beat-synchronization",
    "number": 112,
    "title": "Beat Synchronization",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh/cảm ứng",
    "instructions": "Chạm đúng nhịp và giữ nhịp khi tiếng dẫn tắt",
    "durationSec": 90
  },
  {
    "id": "melody-memory",
    "number": 113,
    "title": "Melody Memory",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Nhận ra giai điệu đã nghe hoặc nốt bị đổi",
    "durationSec": 90
  },
  {
    "id": "sound-localization",
    "number": 114,
    "title": "Sound Localization",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh stereo",
    "instructions": "Đoán hướng nguồn âm",
    "durationSec": 90
  },
  {
    "id": "timbre-identification",
    "number": 115,
    "title": "Timbre Identification",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Nhận diện nhạc cụ/giọng phát ra cùng một nốt",
    "durationSec": 90
  },
  {
    "id": "dichotic-listening",
    "number": 116,
    "title": "Dichotic Listening",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Chỉ nghe tai trái/phải theo chỉ định",
    "durationSec": 90
  },
  {
    "id": "tone-counting",
    "number": 117,
    "title": "Tone Counting",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Đếm số tiếng bíp/nốt trong chuỗi nhanh",
    "durationSec": 90
  },
  {
    "id": "chord-quality",
    "number": 118,
    "title": "Chord Quality",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Phân biệt hợp âm trưởng/thứ/tăng/giảm",
    "durationSec": 90
  },
  {
    "id": "missing-beat",
    "number": 119,
    "title": "Missing Beat",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Tìm vị trí phách/nốt bị thiếu trong mẫu",
    "durationSec": 90
  },
  {
    "id": "voice-recognition",
    "number": 120,
    "title": "Voice Recognition",
    "category": "audio",
    "renderer": "audio",
    "form": "Âm thanh",
    "instructions": "Nhận diện người nói hoặc cảm xúc trong giọng",
    "durationSec": 90
  },
  {
    "id": "steady-hand-trace",
    "number": 121,
    "title": "Steady Hand Trace",
    "category": "motor",
    "renderer": "canvas2d",
    "form": "2D/cảm ứng",
    "instructions": "Kéo theo đường cong mà không chạm biên",
    "durationSec": 90
  },
  {
    "id": "precision-drag",
    "number": 122,
    "title": "Precision Drag",
    "category": "motor",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Kéo vật vào đúng vị trí/hướng",
    "durationSec": 90
  },
  {
    "id": "balance-tilt",
    "number": 123,
    "title": "Balance Tilt",
    "category": "motor",
    "renderer": "dom",
    "form": "Cảm ứng/con quay",
    "instructions": "Giữ vật thăng bằng bằng nghiêng/kéo",
    "durationSec": 90
  },
  {
    "id": "bilateral-coordination",
    "number": 124,
    "title": "Bilateral Coordination",
    "category": "motor",
    "renderer": "canvas2d",
    "form": "2D/cảm ứng",
    "instructions": "Điều khiển hai vật bằng hai tay/chuột + phím",
    "durationSec": 90
  },
  {
    "id": "moving-target-tracking",
    "number": 125,
    "title": "Moving Target Tracking",
    "category": "motor",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Giữ con trỏ/tâm ngắm trên vật chuyển động",
    "durationSec": 90
  },
  {
    "id": "mirror-drawing",
    "number": 126,
    "title": "Mirror Drawing",
    "category": "motor",
    "renderer": "canvas2d",
    "form": "2D/cảm ứng",
    "instructions": "Vẽ theo hình nhưng điều khiển bị đảo gương",
    "durationSec": 90
  },
  {
    "id": "rhythm-counting",
    "number": 127,
    "title": "Rhythm + Counting",
    "category": "motor",
    "renderer": "audio",
    "form": "Âm thanh/cảm ứng",
    "instructions": "Gõ nhịp đồng thời đếm ngược hoặc tính nhẩm",
    "durationSec": 90
  },
  {
    "id": "keyboard-mouse-task",
    "number": 128,
    "title": "Keyboard + Mouse Task",
    "category": "motor",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Di chuyển bằng phím, chọn/bắn bằng chuột theo luật",
    "durationSec": 90
  },
  {
    "id": "listen-while-typing",
    "number": 129,
    "title": "Listen While Typing",
    "category": "motor",
    "renderer": "audio",
    "form": "Âm thanh/chữ",
    "instructions": "Gõ từ nhìn thấy đồng thời nghe tín hiệu phải phản ứng",
    "durationSec": 90
  },
  {
    "id": "juggling-timing",
    "number": 130,
    "title": "Juggling Timing",
    "category": "motor",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Tung/hứng nhiều vật đúng nhịp",
    "durationSec": 90
  },
  {
    "id": "obstacle-avoidance",
    "number": 131,
    "title": "Obstacle Avoidance",
    "category": "motor",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Điều khiển nhân vật/vật tránh chướng ngại",
    "durationSec": 90
  },
  {
    "id": "fine-motor-sorting",
    "number": 132,
    "title": "Fine Motor Sorting",
    "category": "motor",
    "renderer": "canvas2d",
    "form": "2D/cảm ứng",
    "instructions": "Kéo thả vật nhỏ vào nhóm đúng thật nhanh",
    "durationSec": 90
  },
  {
    "id": "alternate-uses",
    "number": 133,
    "title": "Alternate Uses",
    "category": "creative-social",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Nghĩ nhiều công dụng khác thường cho một vật",
    "durationSec": 90
  },
  {
    "id": "remote-associates",
    "number": 134,
    "title": "Remote Associates",
    "category": "creative-social",
    "renderer": "dom",
    "form": "Chữ",
    "instructions": "Tìm từ liên kết với ba từ cho trước",
    "durationSec": 90
  },
  {
    "id": "micro-story",
    "number": 135,
    "title": "Micro Story",
    "category": "creative-social",
    "renderer": "dom",
    "form": "Chữ/hình",
    "instructions": "Tạo câu chuyện ngắn từ ba từ/hình ngẫu nhiên",
    "durationSec": 90
  },
  {
    "id": "shape-composition",
    "number": 136,
    "title": "Shape Composition",
    "category": "creative-social",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Dùng hình cơ bản tạo vật/con vật theo đề",
    "durationSec": 90
  },
  {
    "id": "emotion-recognition",
    "number": 137,
    "title": "Emotion Recognition",
    "category": "creative-social",
    "renderer": "audio",
    "form": "Hình/âm thanh",
    "instructions": "Nhận diện cảm xúc từ mặt, giọng hoặc tư thế",
    "durationSec": 90
  },
  {
    "id": "false-belief",
    "number": 138,
    "title": "False Belief",
    "category": "creative-social",
    "renderer": "dom",
    "form": "Chữ/hình",
    "instructions": "Dự đoán nhân vật tin điều gì khi họ không thấy thay đổi",
    "durationSec": 90
  },
  {
    "id": "perspective-taking",
    "number": 139,
    "title": "Perspective Taking",
    "category": "creative-social",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Vật trông thế nào từ vị trí của nhân vật khác",
    "durationSec": 90
  },
  {
    "id": "social-cue-sorting",
    "number": 140,
    "title": "Social Cue Sorting",
    "category": "creative-social",
    "renderer": "dom",
    "form": "Chữ/hình",
    "instructions": "Phân loại hành vi/lời nói theo ngữ cảnh xã hội",
    "durationSec": 90
  },
  {
    "id": "geography-guess",
    "number": 141,
    "title": "Geography Guess",
    "category": "creative-social",
    "renderer": "canvas2d",
    "form": "2D/bản đồ",
    "instructions": "Đoán quốc gia/thành phố từ hình dáng, cờ, manh mối",
    "durationSec": 90
  },
  {
    "id": "science-prediction",
    "number": 142,
    "title": "Science Prediction",
    "category": "creative-social",
    "renderer": "mixed",
    "form": "2D/3D",
    "instructions": "Dự đoán hiện tượng vật lý, hóa học, sinh học đơn giản",
    "durationSec": 90
  },
  {
    "id": "timeline-ordering",
    "number": 143,
    "title": "Timeline Ordering",
    "category": "creative-social",
    "renderer": "dom",
    "form": "Chữ/hình",
    "instructions": "Sắp xếp sự kiện/phát minh theo thời gian",
    "durationSec": 90
  },
  {
    "id": "resource-decision",
    "number": 144,
    "title": "Resource Decision",
    "category": "creative-social",
    "renderer": "dom",
    "form": "Chữ/số",
    "instructions": "Phân bổ tiền/thời gian/năng lượng để đạt mục tiêu",
    "durationSec": 90
  }
];
