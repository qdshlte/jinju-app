-- 初始数据导入
-- 插入备用金句作为初始缓存包

INSERT INTO phrase_packages (phrases_json, expires_at, used_count, last_used)
VALUES (
    '{"resonant_phrases": [{"phrase": "万物皆有裂痕，那是光照进来的地方。", "source": "莱昂纳德·科恩", "emotion_coordinates": "治愈-希望-释然", "reason_for_selection": "以精妙隐喻传递治愈力。"}, {"phrase": "此情可待成追忆，只是当时已惘然。", "source": "李商隐", "emotion_coordinates": "遗憾-惘然-追忆", "reason_for_selection": "捕捉人类共通的情感心境。"}, {"phrase": "人生如逆旅，我亦是行人。", "source": "苏轼", "emotion_coordinates": "豁达-超脱", "reason_for_selection": "表达人生如旅途的豁达心境。"}, {"phrase": "黑夜给了我黑色的眼睛，我却用它寻找光明。", "source": "顾城", "emotion_coordinates": "希望-坚韧", "reason_for_selection": "在黑暗中寻找光明的勇气。"}, {"phrase": "山重水复疑无路，柳暗花明又一村。", "source": "陆游", "emotion_coordinates": "希望-惊喜", "reason_for_selection": "困境中总有转机的启示。"}, {"phrase": "世界上只有一种真正的英雄主义，那就是认清生活的真相后依然热爱生活。", "source": "罗曼·罗兰", "emotion_coordinates": "勇气-热爱", "reason_for_selection": "在认清真相后依然保持热爱。"}, {"phrase": "愿你出走半生，归来仍是少年。", "source": "苏轼", "emotion_coordinates": "初心-美好", "reason_for_selection": "历经沧桑仍保持纯真之心。"}, {"phrase": "生活不止眼前的苟且，还有诗和远方的田野。", "source": "高晓松", "emotion_coordinates": "希望-梦想", "reason_for_selection": "鼓励人们追求诗意与远方。"}, {"phrase": "我们都是时间的孩子，在岁月的长河里，慢慢学会长大。", "source": "余华", "emotion_coordinates": "成长-温暖", "reason_for_selection": "在时间中感悟生命的成长。"}, {"phrase": "愿你三冬暖，愿你春不寒，愿你天黑有灯，下雨有伞。", "source": "佚名", "emotion_coordinates": "温暖-祝福", "reason_for_selection": "传递最温暖的祝愿。"}]}',
    datetime('now', '+7 days'),
    0,
    datetime('now')
);

-- 初始化系统配置
INSERT OR IGNORE INTO system_config (key, value, updated_at) VALUES ('last_daily_reset', datetime('now'), datetime('now'));
INSERT OR IGNORE INTO system_config (key, value, updated_at) VALUES ('app_version', '4.0.0', datetime('now'));
INSERT OR IGNORE INTO system_config (key, value, updated_at) VALUES ('db_migrated_at', datetime('now'), datetime('now'));
