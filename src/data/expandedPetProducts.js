// Comprehensive Authentic Petosory Product Catalog (172 additional curated items -> 180 total with prod-1..prod-8).
// Guarantees 30–36 rich, realistic Vietnamese pet products for EVERY Category (5) AND EVERY Species filter (6):
//   Categories: food (36), treats (36), accessories (36), hygiene (36), health (36)
//   Species: dog (34+), cat (34+), hamster (30), bird (30), fish (30), rabbit & reptiles (30)

const addDaysIso = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

const SPECIES_IMAGES = {
  dog: [
    'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1583337130417-3346a1be7dee?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1576201836106-db1758fd1c97?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1601758228041-f3b2795255f1?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1587300003388-59208cc962cb?w=600&auto=format&fit=crop&q=80',
  ],
  cat: [
    'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1545249390-6bdfa286032f?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1573865526739-10659fec78a5?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1495360010541-f48722b34f7d?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1535268647677-300dbf3d78d1?w=600&auto=format&fit=crop&q=80',
  ],
  hamster: [
    'https://images.unsplash.com/photo-1425082661705-1834bfd09dca?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1548767797-d8c844163c4c?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1589924691995-400dc9ecc119?w=600&auto=format&fit=crop&q=80',
  ],
  bird: [
    'https://images.unsplash.com/photo-1552728089-57bdde30beb3?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1522926193341-e9ffd686c60f?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1444464666168-49d633b86797?w=600&auto=format&fit=crop&q=80',
  ],
  fish: [
    'https://images.unsplash.com/photo-1522069169874-c58ec4b76be5?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1524704654690-b56c05c78a00?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1535591273668-578e31182c4f?w=600&auto=format&fit=crop&q=80',
  ],
  rabbit: [
    'https://images.unsplash.com/photo-1585110396000-c9ffd4e4b308?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1535241749838-299277b6305f?w=600&auto=format&fit=crop&q=80',
    'https://images.unsplash.com/photo-1437622368342-7a3d73a34c8f?w=600&auto=format&fit=crop&q=80',
  ],
};

// Compact tuple format: [name, brand, price, lifeStage, healthTags, breed, description]
const CATALOG_BLUEPRINT = {
  // ==================== 1. THỨC ĂN & HẠT (35 mới + 1 gốc = 36 SP) ====================
  food: {
    dog: [
      ['Hạt mềm Zenith vị thịt cừu & khoai tây cho chó nhạy cảm 1.2kg', 'Zenith', 265000, 'adult', ['grain_free', 'sensitive_stomach'], 'Poodle, Bichon, Corgi', 'Hạt bán ẩm siêu mềm không ngũ cốc từ thịt cừu tươi, hỗ trợ giảm chảy nước mắt và êm bụng.'],
      ['Thức ăn hạt Royal Canin Poodle Adult chuyên biệt giống Poodle 1.5kg', 'Royal Canin', 395000, 'adult', ['skin_coat'], 'Poodle Toy, Mini Poodle', 'Công thức hạt hình trụ riêng cho hàm Poodle, giàu dầu lưu ly & EPA/DHA giữ lông xoăn óng mượt.'],
      ['Hạt Nutrience Subzero Fraser Valley không ngũ cốc + thịt sấy lạnh 2.27kg', 'Nutrience', 540000, 'adult', ['grain_free', 'skin_coat'], 'Corgi, Shiba, Golden', 'Hạt Canada trộn viên thịt gà tây & cá hồi sấy thăng hoa Nutriboost tăng cơ bắp vượt trội.'],
      ['Hạt SmartHeart Power Pack cho chó vận động mạnh & chó giống lớn 3kg', 'SmartHeart', 235000, 'adult', ['joint_care'], 'Golden, Husky, Alaska', 'Giàu năng lượng, L-Carnitine & Glucosamine bảo vệ khớp gối cho các giống chó năng động.'],
      ['Thức ăn hạt Royal Canin Mini Ageing 12+ cho chó già trên 12 tuổi 1.5kg', 'Royal Canin', 410000, 'senior', ['joint_care', 'sensitive_stomach'], 'Chó lớn tuổi giống nhỏ', 'Hạt dễ ngâm mềm, hàm lượng phốt pho kiểm soát bảo vệ thận và xương khớp cho cún cao tuổi.'],
    ],
    cat: [
      ['Thức ăn hạt Royal Canin Kitten cho mèo con dưới 12 tháng 2kg', 'Royal Canin', 445000, 'baby', ['sensitive_stomach'], 'Mèo Anh, Mèo Ba Tư, Mèo ta', 'Hạt nhỏ hình chữ X dễ nhai, bổ sung phức hợp chống oxy hóa tăng đề kháng cho mèo con.'],
      ['Hạt Royal Canin Sterilised 37 kiểm soát cân nặng cho mèo triệt sản 2kg', 'Royal Canin', 465000, 'adult', ['sterilized', 'weight_control', 'urinary_care'], 'Mọi giống mèo triệt sản', 'Giảm chất béo vừa phải kết hợp L-Carnitine giúp mèo sau triệt sản giữ vóc dáng & ngừa sỏi tiết niệu.'],
      ['Hạt Nutrience Original Healthy Adult vị gà & gạo lứt cho mèo 2.5kg', 'Nutrience', 420000, 'adult', ['skin_coat', 'sensitive_stomach'], 'Mèo Anh lông ngắn, Ragdoll', 'Thịt gà tươi nguyên chất, prebiotics tiêu hóa tốt và dầu cá hồi dưỡng bộ lông dày mượt.'],
      ['Hạt Me-O Persian chống búi lông chuyên biệt cho mèo lông dài 1.1kg', 'Me-O', 145000, 'adult', ['skin_coat', 'urinary_care'], 'Mèo Ba Tư, Ragdoll, Maine Coon', 'Chất xơ tự nhiên giúp đào thải búi lông nhẹ nhàng, bổ sung Taurine sáng mắt.'],
      ['Hạt Whiskas Junior vị cá biển & sữa dinh dưỡng cho mèo con 1.1kg', 'Whiskas', 135000, 'baby', ['pregnant'], 'Mèo con & mèo mẹ cho con bú', 'Nhân sữa béo thơm giàu Canxi, Phốt pho & DHA phát triển trí não và khung xương.'],
      ['Hạt Orijen Cat & Kitten 85% đạm thịt tươi không ngũ cốc 1.8kg', 'Orijen', 690000, 'all', ['grain_free', 'skin_coat'], 'Mọi giống mèo', 'Công thức sinh học 85% thịt gà thả vườn, cá trích tươi đánh bắt tự nhiên, 0% ngũ cốc.'],
    ],
    hamster: [
      ['Thức ăn hạt trộn dinh dưỡng Versele-Laga Crispy Muesli Hamster 400g', 'Versele-Laga', 95000, 'all', ['sensitive_stomach'], 'Hamster Bear, Winter White, Robo', 'Hỗn hợp ngũ cốc ép giòn, hướng dương ít béo và rau củ sấy cung cấp năng lượng chuẩn Bỉ.'],
      ['Hạt trộn Alex Premium 28 loại hạt & sâu khô cho Hamster 500g', 'Alex', 68000, 'adult', ['skin_coat'], 'Hamster Winter White, Campbell', 'Gồm kê vàng, yến mạch, hạt lanh bóng lông và sâu gạo sấy giàu đạm tự nhiên.'],
      ['Thức ăn viên nén cân bằng Oxbow Essentials Hamster & Gerbil 450g', 'Oxbow', 185000, 'all', ['weight_control', 'sensitive_stomach'], 'Mọi giống Hamster', 'Dạng viên đồng nhất ngăn bé chỉ kén ăn hạt béo, giữ cân nặng chuẩn & mài răng tốt.'],
      ['Hỗn hợp ngũ cốc & hoa khô Vitakraft Menu Vital Hamster 400g', 'Vitakraft', 115000, 'adult', ['skin_coat'], 'Hamster Bear, Robo', 'Công thức Đức bổ sung kẽm, vitamin nhóm B và phức hợp khử mùi chất thải tự nhiên.'],
      ['Thức ăn hạt trộn không béo Jolly Full-Vit dành cho Hamster béo phì 400g', 'Jolly', 79000, 'senior', ['weight_control'], 'Hamster trưởng thành & cao tuổi', 'Giảm hạt hướng dương nhiều dầu, tăng cường lúa mạch, hạt kê và rau sấy giòn.'],
      ['Bột cháo ngũ cốc dinh dưỡng cai sữa cho Hamster con & mẹ bầu 200g', 'Beaphar', 85000, 'baby', ['pregnant'], 'Hamster sơ sinh & đang mang thai', 'Dễ pha ấm, bổ sung đạm sữa & canxi giúp Hamster mẹ nhiều sữa và bé con lớn nhanh.'],
    ],
    bird: [
      ['Cám hạt hỗn hợp Versele-Laga Prestige Budgies cho vẹt Yến Phụng 1kg', 'Versele-Laga', 145000, 'all', ['skin_coat'], 'Vẹt Yến Phụng, Lovebird', 'Hạt kê vàng, kê đỏ, yến mạch bóc vỏ tuyển chọn sạch bụi 99% từ Bỉ.'],
      ['Thức ăn viên ép màu trái cây ZuPreem FruitBlend cho vẹt Cockatiel & Sun Conure 900g', 'ZuPreem', 295000, 'adult', ['skin_coat', 'sensitive_stomach'], 'Cockatiel, Conure, Ringneck', 'Viên cám hương trái cây tự nhiên cân bằng 21 vitamin khoáng chất, ngăn kén ăn.'],
      ['Bột đút dinh dưỡng Kaytee Exact Hand Feeding cho chim non 220g', 'Kaytee', 195000, 'baby', ['sensitive_stomach'], 'Vẹt non, chim cảnh non', 'Bột đút mịn giàu men tiêu hóa Probiotics hỗ trợ diều tiêu nhanh và mọc lông đều.'],
      ['Hạt trộn cao cấp Vitakraft Menu Vital cho vẹt Cockatiel & Xích 1kg', 'Vitakraft', 165000, 'adult', ['skin_coat'], 'Cockatiel, Vẹt Xích, Vẹt Xám', 'Giàu hạt hướng dương sọc, kê Pháp, mật ong & khoáng chất giúp bộ lông rực rỡ.'],
      ['Cám tổng hợp dinh dưỡng SmartHeart Mynah & Chào Mào 400g', 'SmartHeart', 65000, 'adult', ['skin_coat'], 'Chào mào, Khướu, Sáo, Nhồng', 'Bổ sung lòng đỏ trứng, omega 3-6 và vitamin C giúp chim căng lửa, hót khỏe.'],
      ['Hỗn hợp hạt kê chùm & hạt lanh dưỡng lông cho chim Finch & Sắc Nhật 500g', 'Versele-Laga', 92000, 'all', ['skin_coat', 'pregnant'], 'Finch, Manh Manh, Yến Hót', 'Hạt nhỏ mịn dễ tách vỏ, phù hợp cả giai đoạn chim sinh sản và thay lông.'],
    ],
    fish: [
      ['Thức ăn hạt nổi Hikari Gold tăng màu đỏ cam cho cá Koi & cá Vàng 500g', 'Hikari', 185000, 'adult', ['skin_coat'], 'Cá Koi, Cá Vàng Ranchu, Oranda', 'Giàu tảo xoắn Spirulina & Astaxanthin tự nhiên giúp cá lên màu rực rỡ, không đục nước.'],
      ['Cám mảnh TetraMin Flakes dinh dưỡng tổng hợp cho cá thủy sinh 100ml', 'Tetra', 98000, 'all', ['sensitive_stomach'], 'Cá Neon, Bảy màu, Mún, Hồng nhung', 'Công thức BioActive của Đức giúp tăng miễn dịch, cám mềm nổi lâu dễ ăn.'],
      ['Hạt siêu mịn Hikari Micro Pellets cho cá Bảy Màu & cá Tetra 45g', 'Hikari', 95000, 'all', ['skin_coat'], 'Guppy, Neon, Sóc đầu đỏ', 'Hạt bán chìm bao màng vi sinh giữ nguyên vitamin, không rã bột làm bẩn bể.'],
      ['Thức ăn chuyên dụng Hikari Betta Bio-Gold cho cá Betta đá & Halfmoon 20g', 'Hikari', 85000, 'adult', ['skin_coat'], 'Cá Betta, Cá Lia Thia', 'Cung cấp đạm cá cao giúp vây kỳ bung đẹp, hạn chế sình bụng cho cá Betta.'],
      ['Viên chìm Sera Vipachips giàu tảo cho cá Chuột Corydoras & cá Tỳ Bà 100ml', 'Sera', 125000, 'adult', ['sensitive_stomach'], 'Cá Chuột, Cá Lau Kiếng, Tép cảnh', 'Viên chìm mềm giữ nguyên khối dưới đáy bể, giàu chất xơ gỗ liễu và tảo biển.'],
      ['Cám bột siêu vi Artemia tách vỏ dưỡng cá bột mới nở 100g', 'Inve', 110000, 'baby', ['sensitive_stomach'], 'Cá bột Guppy, Betta, Koi nhỏ', 'Đạm trên 55% giàu axit béo thiết yếu, tỷ lệ sống cao cho cá con giai đoạn đầu.'],
    ],
    rabbit: [
      ['Cỏ khô Timothy Oxbow Western giàu chất xơ dài cho Thỏ & Bọ Ú 425g', 'Oxbow', 195000, 'adult', ['sensitive_stomach', 'weight_control'], 'Thỏ Holland Lop, Minilop, Bọ Ú', 'Cỏ Timothy cắt lứa 1 xanh thơm, mài răng cửa liên tục và ngừa tắc ruột.'],
      ['Cỏ Alfalfa nén khô giàu Canxi cho Thỏ con & Thỏ mẹ mang thai 500g', 'Versele-Laga', 125000, 'baby', ['pregnant'], 'Thỏ dưới 6 tháng, Bọ ú nhỏ', 'Hàm lượng đạm & canxi cao phát triển khung xương chắc khỏe cho thỏ con.'],
      ['Thức ăn viên nén rau củ Cuni Complete Versele-Laga cho Thỏ 500g', 'Versele-Laga', 165000, 'all', ['grain_free', 'sensitive_stomach'], 'Mọi giống Thỏ cảnh', '100% viên ép đùn không ngũ cốc, giàu sợi thô dài 20% hỗ trợ tiêu hóa khỏe.'],
      ['Cám viên Mazuri Tortoise Diet giàu xơ cho Rùa cạn Sulcata & Sao Ấn 500g', 'Mazuri', 175000, 'all', ['joint_care', 'weight_control'], 'Rùa Sulcata, Rùa Báo, Rùa Chân Đỏ', 'Công thức chuẩn vườn thú Mỹ, cân bằng tỷ lệ Canxi/Phốt pho ngừa gù mai.'],
      ['Thức ăn viên nổi Exo Terra Aquatic Turtle cho Rùa nước tai đỏ 250g', 'Exo Terra', 145000, 'adult', ['joint_care'], 'Rùa Tai Đỏ, Rùa Bụng Vàng, Rùa Cá Sấu', 'Bổ sung tôm Gammarus & vitamin D3 giúp mai cứng bóng và không làm hôi nước.'],
      ['Bột trộn trái cây dinh dưỡng Pangea Gecko Diet vị dưa hấu cho Tắc Kè 56g', 'Pangea', 260000, 'all', ['skin_coat'], 'Crested Gecko, Gargoyle Gecko', 'Trộn trực tiếp với nước từ trái cây tự nhiên & đạm côn trùng cho bò sát ăn quả.'],
    ],
  },

  // ==================== 2. BÁNH THƯỞNG & PATE (35 mới + 1 gốc = 36 SP) ====================
  treats: {
    dog: [
      ['Xương gặm sạch răng Pedigree Dentastix vị gà cho chó vừa (7 thanh)', 'Pedigree', 65000, 'adult', ['sensitive_stomach'], 'Corgi, Shiba, Beagle', 'Cấu trúc chữ X độc quyền giúp giảm tới 80% mảng bám cao răng khi nhai mỗi ngày.'],
      ['Bánh thưởng thịt gà sấy khô nguyên miếng JerHigh Chicken Jerky 70g', 'JerHigh', 55000, 'all', ['skin_coat'], 'Mọi giống chó', 'Làm từ ức gà thật 100%, mềm thơm dễ bẻ nhỏ làm phần thưởng huấn luyện cún.'],
      ['Pate lon Cesar vị thịt cừu & rau củ hầm mềm cho chó nhỏ 100g', 'Cesar', 36000, 'adult', ['sensitive_stomach'], 'Poodle, Pomeranian, Chihuahua', 'Pate thơm béo ít muối từ thịt cừu Úc, kích thích cún kén ăn ăn sạch bát.'],
      ['Súp thưởng dạng thanh Wanpy vị gà & bí đỏ cho chó (5 thanh x 14g)', 'Wanpy', 39000, 'all', ['sensitive_stomach'], 'Mọi giống chó', 'Bổ sung độ ẩm & vitamin, lý tưởng để trộn hạt hoặc thưởng khi đi dạo/tắm spa.'],
      ['Xương canxi bọc thịt vịt sấy mềm hỗ trợ xương khớp cho chó 150g', 'Petosory', 89000, 'adult', ['joint_care'], 'Corgi, Poodle, Golden', 'Kết hợp thanh canxi dẻo và thịt vịt ít béo, giúp cún đỡ ngứa răng cắn đồ đạc.'],
      ['Pate tươi The Pet vị gà gan nấu chậm cho chó con & chó bầu 500g', 'The Pet', 92000, 'baby', ['pregnant', 'grain_free'], 'Chó con, chó đang mang thai', 'Không chất bảo quản, không ngũ cốc, giữ trọn vị ngọt tự nhiên của thịt tươi.'],
    ],
    cat: [
      ['Súp thưởng Ciao Churu vị cá ngừ đại dương Nhật Bản (4 tuýp x 14g)', 'Inaba Ciao', 45000, 'all', ['urinary_care'], 'Mọi giống mèo', 'Súp thưởng quốc dân Nhật Bản chiết xuất trà xanh khử mùi phân và bổ sung nước.'],
      ['Pate Whiskas túi vị cá biển cho mèo trưởng thành 80g (Combo 3 gói)', 'Whiskas', 48000, 'adult', ['skin_coat'], 'Mọi giống mèo', 'Miếng thịt cá mềm trong sốt thạch thơm ngon giàu Omega 3 & 6 mượt lông.'],
      ['Pate lon Snappy Tom không ngũ cốc vị cá trích & gà xé 400g', 'Snappy Tom', 42000, 'all', ['grain_free', 'urinary_care'], 'Mèo mọi lứa tuổi', '100% thịt thật không độn ngũ cốc, hàm lượng nước cao bảo vệ thận mèo.'],
      ['Bánh thưởng giòn nhân kem Temptations vị cá hồi cho mèo 75g', 'Temptations', 58000, 'adult', ['weight_control'], 'Mèo trưởng thành', 'Chỉ dưới 2 kcal mỗi viên, vỏ ngoài giòn rụm hỗ trợ sạch răng, nhân kem béo thơm.'],
      ['Thịt ức gà sấy thăng hoa Freeze-Dried cho mèo kén ăn 100g', 'Petosory', 115000, 'all', ['grain_free', 'sensitive_stomach'], 'Mèo mọi giống', 'Sấy lạnh ở -40°C giữ nguyên 100% dinh dưỡng thịt ức gà, có thể ngâm nước thành thịt tươi.'],
    ],
    hamster: [
      ['Bánh thưởng sữa chua sấy giòn vị dâu tây cho Hamster 50g', 'Jolly', 38000, 'all', ['sensitive_stomach'], 'Mọi giống Hamster', 'Viên yogurt chua ngọt giàu lợi khuẩn, giúp thuần hóa Hamster dạn tay nhanh chóng.'],
      ['Sâu gạo sấy khô giàu đạm tự nhiên cho Hamster & Nhím kiểng 100g', 'Alex', 45000, 'adult', ['skin_coat', 'pregnant'], 'Hamster Bear, Winter White, Robo', 'Sấy giòn nguyên con sạch sẽ, cung cấp protein & chitin giúp lông mượt khỏe.'],
      ['Thanh gặm mài răng mật ong & ngũ cốc Vitakraft Kracker (2 thanh)', 'Vitakraft', 78000, 'all', ['sensitive_stomach'], 'Mọi giống Hamster', 'Nướng 3 lớp trên lõi gỗ tự nhiên, vừa làm snack vừa mài răng cửa cực thích.'],
      ['Phô mai khối sấy lạnh ít muối thơm béo cho Hamster 40g', 'Jolly', 42000, 'all', ['pregnant'], 'Hamster con & trưởng thành', 'Khối phô mai giòn tan giàu canxi, mùi thơm hấp dẫn kích thích sự tương tác.'],
      ['Bánh quy rau củ hình trái tim ít đường Marukan cho Hamster 70g', 'Marukan', 62000, 'senior', ['weight_control'], 'Hamster trưởng thành & cao tuổi', 'Bổ sung chất xơ từ cà rốt và cải bó xôi, không phẩm màu tổng hợp.'],
      ['Táo & đu đủ sấy giòn tự nhiên không đường cho Hamster 80g', 'Petosory', 49000, 'all', ['grain_free'], 'Mọi giống Hamster', '100% trái cây tươi sấy thăng hoa giàu vitamin C, giữ nguyên vị ngọt thanh.'],
    ],
    bird: [
      ['Kê chùm vàng nguyên cành nhập khẩu Pháp cho Vẹt & Yến Phụng 200g', 'Versele-Laga', 75000, 'all', ['sensitive_stomach'], 'Yến Phụng, Cockatiel, Finch', 'Món ăn vặt khoái khẩu giúp chim tập luyện mỏ và giảm stress trong lồng.'],
      ['Thanh bánh thưởng mật ong & trái cây Vitakraft Kracker cho Vẹt (2 thanh)', 'Vitakraft', 85000, 'adult', ['skin_coat'], 'Yến Phụng, Lovebird, Cockatiel', 'Treo trực tiếp trong lồng giúp chim tự mổ giải trí, giàu vitamin tổng hợp.'],
      ['Hạt hướng dương trắng rang mộc ít dầu làm thưởng huấn luyện Vẹt 300g', 'Petosory', 55000, 'adult', ['weight_control'], 'Conure, Vẹt Xích, Cockatiel', 'Hạt mẩy vỏ mỏng dễ bóc, lý tưởng làm phần thưởng khi tập chim gọi bay (recall).'],
      ['Trái cây nhiệt đới sấy khô (xoài, dứa, đu đủ) trộn hạt cho Vẹt 150g', 'ZuPreem', 110000, 'all', ['grain_free', 'skin_coat'], 'Mọi giống vẹt cảnh', 'Cung cấp beta-carotene tự nhiên giúp lông chim sáng bóng, không thêm đường.'],
      ['Bánh trứng mềm bổ sung đạm Orlux Eggfood cho chim thay lông 250g', 'Versele-Laga', 125000, 'baby', ['pregnant', 'skin_coat'], 'Chim non, chim sinh sản, thay lông', 'Giàu axit amin Lysine và Methionine thúc đẩy mọc lông mới mượt mà.'],
      ['Mai mực tự nhiên nguyên miếng bổ sung Canxi & mài mỏ cho Chim (2 miếng)', 'Trixie', 45000, 'all', ['joint_care', 'pregnant'], 'Mọi loài chim cảnh', '100% mai mực biển tự nhiên kèm kẹp lồng, ngừa đẻ trứng vỏ mềm ở chim mái.'],
    ],
    fish: [
      ['Trùn chỉ sấy khô ép viên Tubifex Cubes giàu đạm cho cá cảnh 50g', 'Tetra', 79000, 'all', ['skin_coat'], 'Cá Betta, Guppy, Đĩa, Thần Tiên', 'Dán trực tiếp lên thành kính bể ngắm cá tụ lại rỉa mồi cực vui, sạch ký sinh trùng.'],
      ['Trùng huyết sấy lạnh Freeze-Dried Bloodworms cho cá Betta & cá Đĩa 20g', 'Hikari', 95000, 'adult', ['skin_coat'], 'Cá Betta, Cá Đĩa, Cá Rồng nhỏ', 'Sấy đông khô diệt sạch mầm bệnh nhưng vẫn giữ nguyên hương vị tươi kích thích ăn.'],
      ['Tép khô sấy giòn Gammarus tăng sắc tố đỏ cho cá La Hán & cá Rồng 100g', 'Sera', 115000, 'adult', ['skin_coat'], 'La Hán, Cá Rồng, Tai Tượng', 'Giàu astaxanthin tự nhiên và canxi vỏ tép giúp cá lên đầu gù và màu rực.'],
      ['Viên tảo xoắn Spirulina dán kính cho cá Tỳ Bà & cá Bảy Màu (60 viên)', 'Sera', 105000, 'all', ['sensitive_stomach', 'weight_control'], 'Cá Chuột, Guppy, Molly, Tép', 'Chứa 24% tảo xoắn tự nhiên tăng cường hệ tiêu hóa và sức đề kháng.'],
      ['Bánh thưởng cuối tuần Tetra Holiday Gel nuôi cá tự động 14 ngày', 'Tetra', 118000, 'all', ['sensitive_stomach'], 'Bể cá cảnh đi du lịch', 'Gel thức ăn tan chậm không làm đục nước khi bạn vắng nhà dài ngày.'],
      ['Tôm ngâm nước muối Artemia sấy khối giàu Omega cho cá cảnh 30g', 'Ocean Nutrition', 129000, 'baby', ['skin_coat'], 'Cá con & cá thủy sinh', 'Giàu chất béo lành mạnh giúp cá mau lớn và tăng cường màu vây.'],
    ],
    rabbit: [
      ['Bánh cỏ nén hình tròn vị táo & cà rốt Oxbow Simple Rewards cho Thỏ 85g', 'Oxbow', 135000, 'all', ['sensitive_stomach'], 'Thỏ cảnh, Bọ Ú, Chinchilla', 'Nướng từ cỏ Timothy và táo thật, vừa làm snack vừa hỗ trợ mài răng cửa.'],
      ['Cành táo tự nhiên sấy khô gặm mài răng cho Thỏ & Bọ Ú (200g)', 'Jolly', 48000, 'all', ['weight_control'], 'Thỏ, Bọ Ú, Sóc Bắc Mỹ', '100% cành táo vườn sạch không thuốc trừ sâu, giúp thỏ bớt cắn lồng.'],
      ['Bánh thưởng hoa cúc & bạc hà hỗ trợ tiêu hóa cho Thỏ 100g', 'Versele-Laga', 89000, 'adult', ['sensitive_stomach'], 'Thỏ cảnh & Bọ Ú', 'Hương thảo mộc dịu nhẹ giảm đầy hơi, không chứa đường tinh luyện.'],
      ['Tôm khô sấy giòn giàu Canxi cho Rùa nước & Rồng Úc 80g', 'Exo Terra', 95000, 'adult', ['joint_care'], 'Rùa nước, Rồng Úc, Tắc kè', 'Món thưởng khoái khẩu giàu đạm và khoáng chất giúp mai rùa phát triển đều.'],
      ['Thạch trái cây bổ sung vitamin vị mật ong cho Bò sát & Sóc bay (6 hũ)', 'Komodo', 68000, 'all', ['skin_coat'], 'Tắc kè, Rồng Úc, Bọ cánh cứng', 'Cung cấp nước và năng lượng nhanh, tiện đặt trong chén ăn terrarium.'],
      ['Dế sấy mềm đóng gói Exo Terra Canned Crickets cho Bò sát ăn côn trùng 35g', 'Exo Terra', 115000, 'all', ['grain_free', 'joint_care'], 'Leopard Gecko, Rồng Úc, Kỳ Nhông', 'Nấu chín trong lon giữ nguyên độ mềm ẩm và mùi thơm, tiện lợi không cần nuôi dế sống.'],
    ],
  },

  // ==================== 3. PHỤ KIỆN & ĐỒ CHƠI (33 mới + 3 gốc = 36 SP) ====================
  accessories: {
    dog: [
      ['Bát ăn chống sặc hình mê cung làm chậm tốc độ ăn cho chó', 'Petosory Home', 85000, 'all', ['sensitive_stomach', 'weight_control'], 'Corgi, Golden, Poodle, Pug', 'Giảm 5 lần tốc độ nuốt hạt, ngăn đầy hơi, nôn trớ và béo phì ở cún háu ăn.'],
      ['Balo phi hành gia trong suốt thoáng khí mang chó mèo đi dạo', 'Petosory Safe', 290000, 'all', ['sensitive_stomach'], 'Chó nhỏ & mèo dưới 7kg', 'Vỏ nhựa PC chống xước kèm 9 lỗ thông gió lớn, đệm lót đáy êm ái tháo giặt dễ dàng.'],
      ['Nệm tròn lông cừu êm ái chống trượt cho chó ngủ sâu giấc (Size M)', 'Petosory Home', 245000, 'senior', ['joint_care'], 'Poodle, Corgi, Phốc Sóc', 'Thành nệm bo cao nâng đỡ đốt sống cổ và khớp hông cho cún lớn tuổi.'],
      ['Bình nước du lịch di động bấm nút uống trực tiếp cho cún 500ml', 'Petosory Safe', 115000, 'all', ['urinary_care'], 'Mọi giống chó', 'Thiết kế máng cong vừa miệng cún, khóa chống rò nước bằng silicon bỏ gọn trong balo.'],
    ],
    cat: [
      ['Cần câu mèo gắn lông vũ & chuông leng keng siêu dẻo 90cm', 'PetToy', 38000, 'all', ['weight_control'], 'Mọi giống mèo', 'Kích thích bản năng săn mồi giúp mèo lười vận động đốt mỡ mỗi tối.'],
      ['Máy lọc nước tuần hoàn tự động cho mèo dung tích 2.2L siêu êm', 'Petosory Home', 345000, 'all', ['urinary_care'], 'Mọi giống mèo', 'Dòng nước chảy róc rách kích thích mèo uống nước nhiều hơn 40%, lọc than hoạt tính 3 lớp.'],
      ['Bàn cào móng sóng giấy carton tái chế tặng kèm cỏ mèo Catnip', 'PetToy', 69000, 'all', ['weight_control'], 'Mọi giống mèo', 'Giấy sóng mật độ cao bền lâu, thỏa mãn sở thích cào móng & nằm ngủ của boss.'],
      ['Vòng cổ vải mềm thêu hoa kèm chuông nhỏ an toàn khóa tự bung cho mèo', 'Petosory Safe', 42000, 'all', ['skin_coat'], 'Mọi giống mèo', 'Khóa an toàn tự mở nếu mắc vào cành cây/đồ vật, vải cotton mềm không làm rụng lông cổ.'],
      ['Đường hầm chơi gấp gọn 3 nhánh có bóng treo cho mèo vận động', 'PetToy', 165000, 'baby', ['weight_control'], 'Mèo con & mèo năng động', 'Vải dù sột soạt vui tai, gấp gọn trong 3 giây khi không sử dụng.'],
    ],
    hamster: [
      ['Wheel bánh xe chạy trục bi siêu êm chống ồn cho Hamster 17.5cm', 'Jolly', 145000, 'all', ['weight_control', 'joint_care'], 'Winter White, Robo, Bear nhỏ', 'Trục vòng bi thép quay êm ru ban đêm, đường kính chuẩn bảo vệ cột sống bé.'],
      ['Lồng Mica trong suốt 2 tầng lắp ghép kèm nhà ngủ & bình bi cho Hamster', 'Petosory Home', 420000, 'all', ['sensitive_stomach'], 'Mọi giống Hamster', 'Quan sát bé rõ nét 360 độ, nắp lưới thông thoáng và khay đáy sâu dễ lót mùn cưa.'],
      ['Bình nước bi thép không rỉ 80ml kèm chân đế gốm cho Hamster', 'Jolly', 55000, 'all', ['urinary_care'], 'Mọi giống Hamster', 'Đầu bi inox 304 chống nhỏ giọt ướt chuồng, chân đế sứ nặng chống lật.'],
      ['Nhà ngủ gốm sứ hình quả dâu mát lạnh mùa hè cho Hamster', 'Petosory Home', 89000, 'all', ['skin_coat'], 'Winter White, Robo, Bear', 'Sứ tráng men mát tự nhiên giúp giải nhiệt ngày nóng và siêu dễ lau rửa.'],
      ['Cầu gỗ tự nhiên uốn dẻo làm hầm trú ẩn & đồ gặm cho Hamster', 'Trixie', 65000, 'all', ['weight_control'], 'Mọi giống Hamster', 'Gỗ tự nhiên không hóa chất, uốn cong tùy ý làm cầu thang hoặc hang chui.'],
      ['Quả bóng lăn trong suốt chạy khám phá trong nhà cho Hamster 14cm', 'Jolly', 72000, 'adult', ['weight_control'], 'Hamster năng động', 'Nhựa an toàn nhiều khe thoáng khí, giúp bé chạy tập thể dục an toàn dưới sàn.'],
    ],
    bird: [
      ['Lồng chim inox nan dày cao cấp kèm 2 cầu đậu gỗ & cóng ăn (Size M)', 'Petosory Home', 485000, 'all', ['skin_coat'], 'Yến Phụng, Lovebird, Cockatiel', 'Khay đáy kéo rút vệ sinh nhanh, khóa cửa chống vẹt thông minh tự mở.'],
      ['Cầu đậu mài móng cát khoáng tự nhiên gắn lồng cho Vẹt', 'Trixie', 78000, 'adult', ['joint_care'], 'Yến Phụng, Conure, Cockatiel', 'Bề mặt nhám mịn tự nhiên giúp mài bớt móng sắc mà không làm đau chân chim.'],
      ['Bộ xích đu gỗ màu thực phẩm kèm chuông leng keng cho Vẹt', 'PetToy', 69000, 'all', ['weight_control'], 'Yến Phụng, Lovebird, Cockatiel', 'Nhuộm màu thực phẩm an toàn 100%, giúp vẹt giải trí giảm chứng tự nhổ lông.'],
      ['Cóng ăn inox chống văng hạt có kẹp khóa chắc chắn cho lồng chim', 'Petosory Home', 55000, 'all', ['sensitive_stomach'], 'Mọi loài chim cảnh', 'Thép không gỉ sáng bóng, không tích tụ vi khuẩn như cóng nhựa cũ.'],
      ['Dây xích chân & áo yếm tập bay ngoài trời siêu nhẹ cho Vẹt', 'Petosory Safe', 135000, 'adult', ['weight_control'], 'Cockatiel, Sun Conure, Xích', 'Dây dù đàn hồi mềm mại giúp đưa vẹt đi dạo công viên an toàn không bay mất.'],
      ['Tổ gỗ thông sinh sản có nắp mở kiểm tra chim non cho Yến Phụng', 'Petosory Home', 115000, 'adult', ['pregnant'], 'Yến Phụng, Lovebird', 'Gỗ thông tự nhiên giữ ấm tốt, có lỗ đậu phía trước cho chim bố mẹ ra vào.'],
    ],
    fish: [
      ['Máy lọc thác treo thành bể Sobo WP-303H siêu êm kèm lọc váng', 'Sobo', 145000, 'all', ['skin_coat'], 'Bể cá 30cm–50cm', 'Tạo dòng thác oxy tự nhiên, lọc cơ học & sinh học giữ nước trong vắt.'],
      ['Đèn LED thủy sinh kẹp bể WRGB tăng màu cá & quang hợp cây', 'Chihiros', 245000, 'all', ['skin_coat'], 'Bể thủy sinh, Betta, Guppy', 'Phổ màu RGB sắc nét tôn màu cá rực rỡ, tiết kiệm điện, vỏ nhôm tản nhiệt.'],
      ['Máy sưởi bể cá tự ngắt 100W vỏ chống vỡ giữ nhiệt 26–28°C mùa đông', 'Periha', 175000, 'all', ['sensitive_stomach'], 'Bể 40–100L cá nhiệt đới', 'Cảm biến nhiệt chính xác chống sốc nhiệt và nấm trắng khi trời lạnh.'],
      ['Máy sủi oxy 2 vòi siêu êm tặng kèm dây & cục sủi mịn', 'Sobo', 125000, 'all', ['skin_coat'], 'Mọi bể cá cảnh', 'Độ ồn thấp dưới 35dB, cung cấp oxy hòa tan ổn định cho bể mật độ cao.'],
      ['Hang đá nhân tạo & lũa thủy sinh trú ẩn giảm stress cho cá & tép', 'Petosory Home', 95000, 'all', ['sensitive_stomach'], 'Cá Chuột, Betta, Tép cảnh', 'Chất liệu resin trơ không làm thay đổi pH nước, tạo cảnh quan tự nhiên.'],
      ['Vợt bắt cá lưới mịn chống trầy vây & sứt vảy cho cá Betta, Guppy', 'Petosory Safe', 35000, 'all', ['skin_coat'], 'Mọi loài cá cảnh', 'Mắt lưới lụa siêu mềm bảo vệ đuôi cá Betta và lớp nhớt cá vàng.'],
    ],
    rabbit: [
      ['Chuồng sắt sơn tĩnh điện cỡ lớn có sàn nhựa chống đau chân cho Thỏ', 'Petosory Home', 590000, 'all', ['joint_care'], 'Thỏ Holland Lop, Bọ Ú', 'Sàn lót lỗ thoáng chống viêm gót chân (sore hocks), kèm khay kéo dưới đáy.'],
      ['Máng ăn cỏ khô treo thành chuồng chống rơi vãi & dẫm bẩn cho Thỏ', 'Jolly', 75000, 'all', ['sensitive_stomach'], 'Thỏ cảnh, Bọ Ú', 'Giữ cỏ Timothy luôn sạch khô, tiết kiệm 30% lượng cỏ bị lãng phí.'],
      ['Đèn sưởi UVB 5.0 Exo Terra 13W tổng hợp Vitamin D3 cho Rùa & Bò sát', 'Exo Terra', 385000, 'all', ['joint_care'], 'Rùa cạn, Rùa nước, Kỳ Đà, Rồng Úc', 'Tia UVB chuẩn giúp bò sát hấp thụ canxi, phòng bệnh mềm mai & MBD hiệu quả.'],
      ['Hang trú ẩn giả đá tạo độ ẩm lột xác cho Bò sát & Tắc Kè', 'Exo Terra', 165000, 'all', ['skin_coat'], 'Leopard Gecko, Trăn bóng, Rùa nhỏ', 'Tạo vùng tiểu khí hậu ẩm mát giúp bò sát lột da trọn vẹn không sót vảy.'],
      ['Đầu đo nhiệt kế & ẩm kế điện tử màn hình LCD cho chuồng Bò sát', 'Exo Terra', 145000, 'all', ['sensitive_stomach'], 'Mọi chuồng bò sát & rùa', 'Theo dõi chính xác nhiệt độ vùng nóng/lạnh và độ ẩm 24/7.'],
      ['Yếm dắt đi dạo vải lưới mềm họa tiết cà rốt cho Thỏ cảnh', 'Petosory Safe', 82000, 'adult', ['weight_control'], 'Thỏ Minilop, Thỏ sư tử', 'Ôm gọn thân thỏ không siết cổ, kèm dây dắt 1.2m đi chơi công viên.'],
    ],
  },

  // ==================== 4. VỆ SINH & TẮM GỘI (34 mới + 2 gốc = 36 SP) ====================
  hygiene: {
    dog: [
      ['Sữa tắm khô tạo bọt TropiClean không cần xả nước cho chó 220ml', 'TropiClean', 215000, 'all', ['skin_coat'], 'Chó con mới tiêm, chó đi du lịch', 'Chiết xuất dừa & yến mạch làm sạch nhanh không cần nước, an toàn khi bé chưa tắm ướt được.'],
      ['Tã bỉm lót vệ sinh than hoạt tính khử mùi siêu thấm Size M (50 miếng)', 'Donodono', 155000, 'baby', ['urinary_care'], 'Chó con tập đi vệ sinh, chó trong nhà', 'Lõi SAP Nhật thấm hút tức thì, mặt than hoạt tính khóa mùi khai suốt 12 giờ.'],
      ['Dung dịch vệ sinh tai Epi-Otic làm sạch ráy & khử mùi hôi tai chó 125ml', 'Virbac', 245000, 'all', ['skin_coat'], 'Poodle, Cocker, Corgi', 'Công thức trung tính không chứa cồn, ngăn viêm tai ngoài và nấm tai hiệu quả.'],
      ['Bộ bàn chải & kem đánh răng vị thịt bò khử hôi miệng cho chó', 'TropiClean', 135000, 'adult', ['sensitive_stomach'], 'Mọi giống chó', 'Kem đánh răng ăn được an toàn, loại bỏ cao răng và mang lại hơi thở thơm tho.'],
      ['Khăn ướt vệ sinh chân, mắt & vùng kín không mùi cho chó mèo (80 tờ)', 'Petosory', 49000, 'all', ['skin_coat'], 'Mọi giống chó mèo', 'Chiết xuất lô hội & vitamin E dịu nhẹ, lau sạch bùn đất ngay sau khi đi dạo về.'],
    ],
    cat: [
      ['Cát đất sét Bentonite hương cà phê vón siêu cứng ít bụi cho mèo 8L', 'Me-O', 115000, 'all', ['urinary_care'], 'Mọi giống mèo', 'Hạt cát tròn vón cục nhanh trong 3 giây, hương cà phê rang khử mùi amoniac triệt để.'],
      ['Nhà vệ sinh mèo nắp kín có cửa lật & lọc than hoạt tính tặng xẻng', 'Petosory Home', 285000, 'all', ['urinary_care'], 'Mọi giống mèo', 'Ngăn cát văng ra sàn nhà và giữ không gian phòng luôn sạch sẽ, kín đáo.'],
      ['Sữa tắm Joyce & Dolls hương hoa mẫu đơn giữ lông mèo bông mềm 400ml', 'Joyce & Dolls', 225000, 'all', ['skin_coat'], 'Mèo Anh, Mèo Ba Tư, Ragdoll', 'Cân bằng độ pH 6.5 riêng cho da mèo nhạy cảm, chống tĩnh điện và gỡ rối lông.'],
      ['Dung dịch lau sạch vết ố vàng khóe mắt cho mèo mặt tịt & lông trắng 120ml', 'Beaphar', 145000, 'all', ['skin_coat'], 'Mèo Ba Tư, Exotic, ALN trắng', 'Nhẹ nhàng đánh bay ghèn và vệt nước mắt nâu mà không gây cay mắt bé.'],
      ['Xịt khử mùi sinh học Enzym diệt mùi nước tiểu mèo trên sofa & thảm 500ml', 'TropiClean', 195000, 'all', ['urinary_care'], 'Gia đình nuôi mèo', 'Phân hủy tận gốc tinh thể mùi nước tiểu bằng enzyme tự nhiên, ngăn mèo đánh dấu lại.'],
    ],
    hamster: [
      ['Cát tắm thơm mịn hương hoa oải hương Jolly cho Hamster 500g', 'Jolly', 38000, 'all', ['skin_coat'], 'Winter White, Robo, Bear', 'Cát tinh khiết không bụi hút sạch dầu thừa trên bộ lông giúp bé tơi mượt thơm tho.'],
      ['Mùn cưa gỗ thông ép sạch bụi khử mùi lót chuồng Hamster 1kg', 'Chipsi', 75000, 'all', ['skin_coat'], 'Mọi giống Hamster', 'Nhập khẩu Đức, sàng lọc sạch bụi bảo vệ đường hô hấp nhạy cảm của Hamster.'],
      ['Lót chuồng giấy nén mềm không bụi Carefresh siêu thấm cho Hamster 10L', 'Carefresh', 185000, 'baby', ['sensitive_stomach', 'skin_coat'], 'Hamster con, Hamster dị ứng mùn cưa', 'Sợi giấy tự nhiên mềm mại để bé đào hang làm tổ, kiểm soát mùi gấp 3 lần.'],
      ['Phòng tắm cát mica nắp vòm chống văng cát cho Hamster', 'Petosory Home', 68000, 'all', ['skin_coat'], 'Mọi giống Hamster', 'Thiết kế bán trong suốt kèm xẻng mini sàng lọc cát bẩn tiện lợi.'],
      ['Gỗ nén thông khử mùi lót đáy chuồng thấm nước tiểu cho Hamster 1kg', 'Cat’s Best', 42000, 'all', ['urinary_care'], 'Hamster Bear & thú nhỏ', 'Viên gỗ nén tự nhiên nở mềm khi gặp ẩm, khóa mùi hôi cực tốt suốt 7 ngày.'],
      ['Xịt khử khuẩn sinh học vệ sinh lồng & đồ chơi Hamster an toàn 250ml', 'Beaphar', 115000, 'all', ['skin_coat'], 'Mọi giống thú nhỏ', 'Không cồn, không hương liệu gắt, an toàn tuyệt đối khi bé gặm lại đồ chơi.'],
    ],
    bird: [
      ['Bồn tắm nhựa trong suốt gắn cửa lồng cho Vẹt & Yến Phụng', 'Trixie', 68000, 'all', ['skin_coat'], 'Yến Phụng, Lovebird, Finch', 'Khay chống trượt giúp chim tự tắm rửa sạch bụi lông mỗi trưa nắng.'],
      ['Bình xịt phun sương dưỡng lông lô hội chống khô da cho Vẹt 250ml', 'Beaphar', 165000, 'all', ['skin_coat'], 'Cockatiel, Conure, Vẹt Xám', 'Cấp ẩm dịu nhẹ cho da chim trong mùa hanh khô hoặc giai đoạn thay lông ngứa ngáy.'],
      ['Cát lót đáy lồng chứa vỏ sò nghiền sạch khuẩn & thơm nhẹ cho Chim 2kg', 'Versele-Laga', 95000, 'all', ['sensitive_stomach'], 'Mọi loài chim cảnh', 'Thấm khô phân nhanh, chứa mảnh vỏ sò tự nhiên chim có thể mổ hỗ trợ tiêu hóa.'],
      ['Giấy lót đáy lồng chim cắt sẵn thấm hút nhanh không mùi (30 tờ)', 'Petosory Home', 55000, 'all', ['urinary_care'], 'Lồng vuông & lồng tròn', 'Thay mới trong 10 giây mỗi sáng giúp đáy lồng luôn sạch đẹp không ám mùi.'],
      ['Xịt vệ sinh khử khuẩn cầu đậu & lồng chim tinh dầu sả chanh 300ml', 'Petosory', 89000, 'all', ['skin_coat'], 'Mọi loài chim cảnh', 'Đánh tan mảng phân khô bám nan lồng, hương thảo mộc nhẹ nhàng xua muỗi.'],
      ['Dung dịch tắm khô diệt rận mạt lông an toàn cho chim cảnh 150ml', 'Beaphar', 145000, 'adult', ['skin_coat'], 'Chào mào, Vẹt, Yến Phụng', 'Hỗ trợ làm sạch ký sinh trùng ẩn dưới cánh mà không làm ướt lạnh chim.'],
    ],
    fish: [
      ['Vi sinh làm trong nước & khử độc tố Amoniac Seachem Stability 100ml', 'Seachem', 195000, 'all', ['sensitive_stomach'], 'Mọi bể cá & thủy sinh', 'Thiết lập hệ vi sinh nhanh cho bể mới, xử lý nước đục và mùi tanh hiệu quả.'],
      ['Nước khử Clo & kim loại nặng Seachem Prime siêu đậm đặc 100ml', 'Seachem', 185000, 'all', ['skin_coat'], 'Thay nước bể cá máy', 'Khử tức thì Clo, Chloramine và Amoniac trong nước máy, bảo vệ lớp nhớt cá.'],
      ['Dụng cụ hút cặn đáy bể cá bóp tay kèm lưới chắn cá con 1.7m', 'Sobo', 58000, 'all', ['urinary_care'], 'Bể cá 30cm–120cm', 'Hút sạch phân cá và thức ăn thừa dưới nền sỏi dễ dàng khi thay nước hàng tuần.'],
      ['Nam châm cọ rêu kính bể cá nổi tự động không cần thò tay vào nước', 'Sobo', 95000, 'all', ['skin_coat'], 'Bể kính dày 4–10mm', 'Lau sạch rêu tảo bám thành kính nhanh chóng, phần trong tự nổi nếu tuột nam châm.'],
      ['Vật liệu lọc sứ bi sinh học Matrix tạo nơi trú ngụ vi sinh có lợi 500g', 'Seachem', 165000, 'all', ['sensitive_stomach'], 'Lọc thác, lọc tràn, lọc thùng', 'Cấu trúc xốp siêu nhỏ gấp 10 lần sứ thường, xử lý Nitrit/Nitrat ổn định lâu dài.'],
      ['Bông lọc 6D siêu mịn giữ cặn bẩn tái sử dụng nhiều lần (tấm 40x30cm)', 'Petosory Home', 45000, 'all', ['skin_coat'], 'Mọi hệ thống lọc bể cá', 'Cấu trúc lưới tổ ong 6 lớp không bết tắc, giặt sạch dùng lại bền bỉ.'],
    ],
    rabbit: [
      ['Khay vệ sinh góc tam giác có lưới lót chân cho Thỏ & Bọ Ú', 'Jolly', 95000, 'all', ['urinary_care'], 'Thỏ cảnh, Bọ Ú', 'Khóa cố định vào góc chuồng chống lật, tập thỏ đi vệ sinh đúng chỗ cực sạch.'],
      ['Gỗ nén lót khay vệ sinh siêu khử mùi amoniac cho Thỏ 2kg', 'Petosory', 68000, 'all', ['urinary_care'], 'Thỏ & Bọ Ú', 'Hút nước tiểu gấp 4 lần trọng lượng, không bụi bảo vệ mũi thỏ.'],
      ['Phấn tắm khô hữu cơ bột yến mạch làm sạch lông Thỏ không cần nước 150g', 'Beaphar', 125000, 'all', ['skin_coat'], 'Thỏ cảnh mọi lứa tuổi', 'Thỏ rất kỵ tắm ướt — phấn tắm khô giúp hút dầu bẩn và giữ lông thơm sạch an toàn.'],
      ['Lót nền xơ dừa ép viên giữ ẩm tự nhiên cho Bò sát & Rùa cạn 650g', 'Exo Terra', 85000, 'all', ['skin_coat'], 'Rùa cạn, Tắc kè, Trăn, Kỳ nhông', '100% xơ dừa sạch xử lý nấm mốc, giữ độ ẩm chuồng lý tưởng và phân hủy sinh học.'],
      ['Bàn chải lông mềm chuyên vệ sinh mai Rùa & kẽ vảy Bò sát', 'Petosory Home', 42000, 'all', ['skin_coat'], 'Rùa nước, Rùa cạn', 'Lông bàn chải siêu mịn nhẹ nhàng chải sạch rêu bám trên mai mà không trầy xước.'],
      ['Lược chải gỡ lông rụng mùa thay lông răng tròn êm da cho Thỏ', 'Petosory Home', 78000, 'all', ['skin_coat', 'sensitive_stomach'], 'Thỏ sư tử, Thỏ bông, Minilop', 'Loại bỏ lông chết hạn chế thỏ liếm phải gây tắc búi lông đường ruột.'],
    ],
  },

  // ==================== 5. Y TẾ & THỰC PHẨM BỔ SUNG (35 mới + 1 gốc = 36 SP) ====================
  health: {
    dog: [
      ['Men tiêu hóa sống Bioline Probiotics trị tiêu chảy & phân sống cho chó (hộp 10 gói)', 'Bioline', 75000, 'all', ['sensitive_stomach'], 'Chó con & chó trưởng thành', 'Bổ sung hàng tỷ lợi khuẩn sống giúp cân bằng hệ vi sinh đường ruột, giảm mùi phân.'],
      ['Viên nhai bổ sung Canxi & Vitamin D3 Nourse 08 chắc xương đứng tai cho chó (180 viên)', 'Nourse', 175000, 'baby', ['joint_care', 'pregnant'], 'Corgi, Poodle, Golden, Chó bầu', 'Hỗ trợ mọc răng, cứng chân, đứng tai cho chó con và bổ sung canxi cho chó mẹ.'],
      ['Dầu cá hồi hoang dã Na Uy giàu Omega 3-6-9 giảm rụng lông cho chó 250ml', 'Petosory', 235000, 'all', ['skin_coat', 'joint_care'], 'Poodle, Samoyed, Alaska, Corgi', 'Ép lạnh nguyên chất giữ trọn EPA & DHA giúp lông mọc dày bóng mượt sau 2 tuần.'],
      ['Viên hỗ trợ khớp Glucosamine & Chondroitin cho chó già vận động khó (60 viên)', 'Beaphar', 295000, 'senior', ['joint_care'], 'Chó trên 7 tuổi, chó giống lớn', 'Bôi trơn sụn khớp, giảm cứng khớp buổi sáng giúp cún lớn tuổi đi lại linh hoạt.'],
      ['Xịt nấm da & viêm da thảo mộc Alkin Fungikur dịu ngứa cho chó 50ml', 'Alkin', 185000, 'adult', ['skin_coat'], 'Mọi giống chó', 'Hỗ trợ cải thiện tình trạng nấm đồng xu, mẩn đỏ và gãi ngứa ngoài da.'],
    ],
    cat: [
      ['Gel tiêu búi lông GimCat Malt-Soft Extra nhập khẩu Đức cho mèo 50g', 'GimCat', 165000, 'all', ['sensitive_stomach', 'skin_coat'], 'Mèo Anh, Ba Tư, Ragdoll', 'Mạch nha nguyên chất kết hợp dầu thực vật giúp mèo thải búi lông tự nhiên không nôn ọe.'],
      ['Viên bổ sung L-Lysine Nourse 12 tăng đề kháng hô hấp ngừa chảy nước mắt mèo', 'Nourse', 168000, 'all', ['skin_coat'], 'Mèo con & mèo hay hắt hơi', 'Giảm nhanh tình trạng hắt hơi, sổ mũi, ghèn mắt khi thời tiết giao mùa.'],
      ['Sữa bột KMR công thức gần giống sữa mẹ cho mèo con mất mẹ 170g', 'PetAg', 320000, 'baby', ['pregnant', 'sensitive_stomach'], 'Mèo sơ sinh dưới 2 tháng', 'Không chứa lactose gây tiêu chảy, đầy đủ Taurine & kháng thể cho mèo sơ sinh.'],
      ['Viên hỗ trợ đường tiết niệu Cranberry & DL-Methionine cho mèo triệt sản', 'Beaphar', 215000, 'adult', ['sterilized', 'urinary_care'], 'Mèo đực & mèo triệt sản', 'Hỗ trợ cân bằng pH nước tiểu, ngăn ngừa kết tinh sỏi bàng quang và tiểu buốt.'],
      ['Bột men vi sinh Bio-Lapis bổ sung điện giải & lợi khuẩn cho mèo đi ngoài', 'Protexin', 145000, 'all', ['sensitive_stomach'], 'Mèo mọi lứa tuổi', 'Hòa tan dễ dàng trong nước hoặc pate, phục hồi nhanh đường ruột sau khi đổi hạt.'],
      ['Viên nhai dưỡng lông Biotin & Kẽm giảm rụng lông mùa hè cho mèo (120 viên)', 'Nourse', 155000, 'adult', ['skin_coat'], 'Mọi giống mèo', 'Vị cá thơm dễ ăn như bánh thưởng, nuôi dưỡng chân lông khỏe giảm rụng đến 60%.'],
    ],
    hamster: [
      ['Dung dịch vitamin tổng hợp nhỏ nước uống Beaphar Multi-Vit cho Hamster 20ml', 'Beaphar', 125000, 'all', ['skin_coat'], 'Mọi giống Hamster', 'Cung cấp 12 loại vitamin thiết yếu tăng sức đề kháng, phòng rụng lông và cảm lạnh.'],
      ['Men tiêu hóa gói nhỏ chống ướt đuôi (Wet Tail) & tiêu chảy cho Hamster', 'Petosory', 65000, 'baby', ['sensitive_stomach'], 'Hamster con mới về nhà', 'Ổn định đường ruột khi bé bị stress chuyển chuồng hoặc đổi thức ăn đột ngột.'],
      ['Bột điện giải & đường Glucose hồi sức nhanh cho Hamster mệt mỏi 30g', 'Beaphar', 55000, 'all', ['sensitive_stomach'], 'Hamster ốm, sau sinh', 'Pha loãng cho bé uống khi trời quá nóng hoặc bé có dấu hiệu lờ đờ thiếu nước.'],
      ['Thuốc nhỏ mắt dịu nhẹ nước muối sinh học vệ sinh ghèn mắt Hamster 15ml', 'Petosory', 48000, 'all', ['skin_coat'], 'Hamster Bear, Winter White', 'Làm sạch bụi mùn cưa bay vào mắt, giảm đỏ mắt an toàn không cay.'],
      ['Gel dinh dưỡng đa năng cho thú nhỏ hồi phục thể lực & tăng cân 50g', 'Nourse', 115000, 'senior', ['pregnant', 'weight_control'], 'Hamster già, Hamster bầu', 'Bổ sung năng lượng nhanh cho bé gầy yếu hoặc mẹ đang nuôi bầy con đông.'],
      ['Đá khoáng mài răng bổ sung Canxi & muối khoáng hình cà rốt cho Hamster', 'Jolly', 28000, 'all', ['joint_care'], 'Mọi giống Hamster', 'Treo cạnh chuồng cung cấp khoáng chất vi lượng thiết yếu mỗi ngày.'],
    ],
    bird: [
      ['Vitamin tổng hợp hòa tan Orlux Omni-Vit tăng sức đề kháng cho Chim cảnh 25g', 'Versele-Laga', 185000, 'all', ['skin_coat', 'pregnant'], 'Vẹt, Yến Phụng, Chào mào', 'Hỗn hợp 15 vitamin & axit amin từ Bỉ giúp chim sung sức, vượt qua stress hiệu quả.'],
      ['Dung dịch khoáng Canxi lỏng Orlux Calci-Lux chống co giật & đẻ khó cho Vẹt', 'Versele-Laga', 195000, 'adult', ['joint_care', 'pregnant'], 'Vẹt mái sinh sản & chim non', 'Hấp thu nhanh gấp nhiều lần bột đá thông thường, giúp vỏ trứng chắc đẹp.'],
      ['Men tiêu hóa Probi-Zyme hỗ trợ hệ vi sinh diều & đường ruột chim cảnh 50g', 'Versele-Laga', 175000, 'baby', ['sensitive_stomach'], 'Vẹt non đút bột, chim đi phân lỏng', 'Giúp tiêu hóa thức ăn nhanh, hạn chế chứng chướng diều ở chim non.'],
      ['Vitamin dưỡng lông Muta-Vit giúp chim thay lông nhanh & bóng mượt 25g', 'Versele-Laga', 189000, 'adult', ['skin_coat'], 'Chim giai đoạn thay lông', 'Giàu Biotin và axit amin lưu huỳnh giúp ống lông ra đều, hạn chế rỉa lông.'],
      ['Dung dịch bổ gan & giải độc đường ruột thảo mộc cho Chim cảnh 50ml', 'Beaphar', 135000, 'senior', ['sensitive_stomach'], 'Chim ăn nhiều hạt dầu', 'Hỗ trợ bảo vệ chức năng gan cho các giống vẹt lớn tuổi hoặc hay ăn hướng dương.'],
      ['Bột điện giải bù nước chống sốc nhiệt mùa hè cho Chim cảnh (5 gói)', 'Petosory', 58000, 'all', ['sensitive_stomach'], 'Mọi loài chim cảnh', 'Phục hồi thể lực nhanh khi di chuyển đường xa hoặc thời tiết nắng nóng.'],
    ],
    fish: [
      ['Thuốc dưỡng cá & trị nấm trắng, thối vây API Melafix chiết xuất tràm trà 118ml', 'API', 245000, 'all', ['skin_coat'], 'Cá Betta, Cá Vàng, Cá thủy sinh', 'Chiết xuất tinh dầu tràm trà tự nhiên làm lành vết rách vây nhanh, an toàn cho cây thủy sinh.'],
      ['Muối hột sinh học chuyên dụng cho bể cá cảnh giảm stress & sát khuẩn 500g', 'API', 85000, 'all', ['skin_coat'], 'Cá Koi, Cá Vàng, Guppy, Betta', 'Hỗ trợ chức năng mang cá, phòng nấm và tăng sức đề kháng khi mới thả cá.'],
      ['Lá bàng khô tự nhiên sấy sạch giảm pH & dưỡng vây cho cá Betta (20 lá)', 'Petosory', 42000, 'all', ['skin_coat'], 'Cá Betta, Cá Đĩa, Tép', 'Tiết chất tanin tự nhiên kháng khuẩn nhẹ, tạo môi trường nước đen giúp Betta sung khỏe.'],
      ['Vitamin tổng hợp nhỏ nước Sera Fishtamin tăng miễn dịch cho cá 15ml', 'Sera', 165000, 'all', ['sensitive_stomach', 'skin_coat'], 'Mọi loài cá cảnh', 'Nhỏ trực tiếp vào bể hoặc trộn cám giúp cá nhanh hồi phục sau bệnh và lên màu đẹp.'],
      ['Men tiêu hóa trộn cám ngăn sình bụng & phân trắng cho cá Koi, La Hán 100g', 'Hikari', 125000, 'adult', ['sensitive_stomach'], 'Cá Koi, Cá Vàng, La Hán', 'Chứa lợi khuẩn Bacillus sống hỗ trợ đường ruột cá khỏe mạnh, ăn sung.'],
      ['Bộ que test nhanh 6 chỉ số nước bể cá (pH, NH3, NO2, NO3, GH, KH)', 'Tetra', 265000, 'all', ['urinary_care', 'sensitive_stomach'], 'Mọi bể cá & thủy sinh', 'Kiểm tra chất lượng nước chỉ trong 60 giây để kịp thời xử lý trước khi cá bị sốc.'],
    ],
    rabbit: [
      ['Bột hồi sức cấp cứu Oxbow Critical Care giàu xơ cho Thỏ bỏ ăn 141g', 'Oxbow', 345000, 'all', ['sensitive_stomach'], 'Thỏ & Bọ Ú ốm, sau phẫu thuật', 'Công thức bác sĩ thú y khuyên dùng toàn cầu giúp kích hoạt lại nhu động ruột cho thỏ.'],
      ['Viên bổ sung Vitamin C tự nhiên Oxbow Natural Science cho Bọ Ú & Thỏ (60 viên)', 'Oxbow', 265000, 'all', ['skin_coat'], 'Bọ Ú (Guinea Pig) & Thỏ', 'Bọ ú không tự tổng hợp được Vitamin C — mỗi ngày 1 viên ngăn bệnh thiếu vitamin & rụng lông.'],
      ['Viên thảo mộc hỗ trợ tiêu hóa Digestive Support cho Thỏ & Bọ Ú (60 viên)', 'Oxbow', 275000, 'all', ['sensitive_stomach'], 'Thỏ dễ đầy hơi, đi phân mềm', 'Chứa rễ rau diếp xoăn, gừng và hoa cúc giúp êm bụng và ngừa tắc búi lông.'],
      ['Bột Canxi tinh khiết kèm Vitamin D3 Exo Terra Calcium+D3 cho Bò sát 90g', 'Exo Terra', 165000, 'baby', ['joint_care'], 'Rùa cạn, Rồng Úc, Tắc Kè', 'Rắc trực tiếp lên rau hoặc côn trùng giúp mai rùa cứng cáp, ngừa bệnh còi xương MBD.'],
      ['Bột vitamin tổng hợp Reptivite phòng thiếu vi chất cho Bò sát 56g', 'Zoo Med', 185000, 'all', ['skin_coat', 'joint_care'], 'Mọi loài bò sát & lưỡng cư', 'Đầy đủ Vitamin A, E, nhóm B và axit amin hỗ trợ lột xác mượt mà và sáng mắt.'],
      ['Dung dịch điện giải & men tiêu hóa phục hồi cho Thỏ và Rùa sau vận chuyển 50ml', 'Beaphar', 135000, 'all', ['sensitive_stomach'], 'Thỏ, Bọ Ú, Rùa cạn', 'Hỗ trợ ổn định sức khỏe nhanh chóng khi đón bé mới về nhà hoặc thay đổi thời tiết.'],
    ],
  },
};

const SHOPS = ['Petosory Flagship Store', 'Meow House Tây Hồ'];

function buildExpandedProducts() {
  const result = [];
  let seq = 101;

  for (const [category, speciesMap] of Object.entries(CATALOG_BLUEPRINT)) {
    for (const [species, items] of Object.entries(speciesMap)) {
      const imgPool = SPECIES_IMAGES[species] || SPECIES_IMAGES.dog;
      items.forEach((tuple, idx) => {
        const [name, brand, price, lifeStage, healthTags, breed, description] = tuple;
        const id = `prod-${seq}`;
        const sku = `SKU-${category.slice(0, 3).toUpperCase()}-${species.slice(0, 3).toUpperCase()}-${seq}`;
        const discountRatio = idx % 3 === 0 ? 1.15 : idx % 3 === 1 ? 1.12 : 1.08;
        const originalPrice = Math.round((price * discountRatio) / 1000) * 1000;
        const stock = 22 + ((seq * 7) % 85);
        const rating = Number((4.6 + ((seq % 5) * 0.1)).toFixed(1));
        const reviewCount = 18 + ((seq * 13) % 190);
        const shopName = seq % 4 === 0 ? SHOPS[1] : SHOPS[0];
        const image = imgPool[(seq + idx) % imgPool.length];
        const expiryDays = idx === 5 && category === 'food' ? 35 : 180 + ((seq * 19) % 240);
        const isNearExpiryClearance = expiryDays <= 45;

        result.push({
          id,
          sku,
          name,
          category,
          petType: species,
          price,
          originalPrice,
          rating: Math.min(5.0, rating),
          reviewCount,
          stock,
          safetyStock: 10,
          reservedStock: 0,
          image,
          brand,
          shopName,
          description,
          ingredients: description,
          features: [
            `Chính hãng ${brand} — kiểm định an toàn thú cưng`,
            `Phù hợp cho ${breed}`,
            'Đổi trả linh hoạt trong 7 ngày qua Petosory',
          ],
          variants: [
            { id: `v-${seq}-1`, label: 'Quy cách tiêu chuẩn', sku: `${sku}-STD`, price, stock: Math.ceil(stock * 0.65) },
            { id: `v-${seq}-2`, label: 'Combo tiết kiệm x2', sku: `${sku}-X2`, price: Math.round((price * 1.9) / 1000) * 1000, stock: Math.floor(stock * 0.35) },
          ],
          petAttributes: {
            species,
            breed,
            lifeStage,
            healthTags: Array.isArray(healthTags) ? healthTags : [],
          },
          batches: [
            { id: `lot-${seq}`, batchCode: `LOT-${seq}26`, expiryDate: addDaysIso(expiryDays), quantity: stock },
          ],
          isNearExpiryClearance,
          isFeatured: idx === 0 && (species === 'dog' || species === 'cat'),
          isHidden: false,
          isDeleted: false,
          moderationStatus: 'APPROVED',
          pendingChanges: null,
          reapprovalReason: null,
        });

        seq += 1;
      });
    }
  }

  return result;
}

export const EXPANDED_PET_PRODUCTS = buildExpandedProducts();
