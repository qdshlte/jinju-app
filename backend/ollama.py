"""
Ollama AI 金句生成模块
作为 Mistral AI 的备用方案，使用 deepseek-r1:1.5b 模型非流式生成金句
"""

import json
import logging
import re
from datetime import datetime
from typing import Any, Dict
import requests

logger = logging.getLogger(__name__)

# Ollama 配置
OLLAMA_BASE_URL = "http://127.0.0.1:11434"
OLLAMA_MODEL = "deepseek-R1:1.5b"
OLLAMA_TIMEOUT = 600  # 请求超时时间


def generate_phrases_from_ollama() -> Dict[str, Any]:
    """
    从 Ollama 的 deepseek-r1:1.5b 模型非流式生成金句
    
    Returns:
        Dict[str, Any]: 与 Mistral 相同的金句数据格式
    """
    try:
        logger.info(f"正在从 Ollama ({OLLAMA_MODEL}) 生成金句数据...")
        
        # 构建提示词
        prompt = """你是一个金句生成器。请生成10条中文金句，以JSON格式返回。

要求：
1. 每条金句包含4个字段：phrase（金句内容）、source（出处）、emotion_coordinates（情感标签，用-分隔）、reason_for_selection（推荐理由）
2. 金句要有深度和启发性，涵盖人生哲理、情感治愈、励志成长等主题
3. 情感标签从以下选择：治愈、希望、释然、遗憾、惘然、追忆、豁达、超脱、坚韧、惊喜、宽广、包容、理想、向往、自信、吸引、坚持、初心、宁静、淡泊、惊喜、感动、温暖、力量
4. 必须返回有效的JSON格式

返回格式示例：
{
  "resonant_phrases": [
    {
      "phrase": "万物皆有裂痕，那是光照进来的地方。",
      "source": "莱昂纳德·科恩",
      "emotion_coordinates": "治愈-希望-释然",
      "reason_for_selection": "以精妙隐喻传递治愈力。"
    }
  ]
}

请生成10条不同的金句。"""

        # 调用 Ollama API
        response = requests.post(
            f"{OLLAMA_BASE_URL}/api/generate",
            json={
                "model": OLLAMA_MODEL,
                "prompt": prompt,
                "stream": False,
                "options": {
                    "temperature": 0.8,
                    "top_p": 0.9,
                    "num_predict": 2048,
                    "repeat_penalty": 1.1
                }
            },
            timeout=OLLAMA_TIMEOUT
        )
        
        response.raise_for_status()
        result = response.json()
        
        # 提取生成的文本
        content = result.get("response", "")
        
        if not content:
            logger.error("Ollama 返回空内容")
            return {"success": False, "error": "Ollama 返回空内容"}
        
        logger.info(f"Ollama 生成内容长度: {len(content)}")
        
        # 尝试从内容中提取JSON
        phrases_data = extract_json_from_response(content)
        
        if phrases_data:
            # 验证和格式化数据
            formatted_phrases = format_phrases(phrases_data)
            
            if formatted_phrases:
                logger.info(f"成功从 Ollama 获取 {len(formatted_phrases)} 条金句")
                return {
                    "success": True,
                    "data": {
                        "resonant_phrases": formatted_phrases,
                        "total_count": len(formatted_phrases),
                        "timestamp": datetime.now().isoformat(),
                        "source": "ollama"
                    }
                }
        
        logger.error("Ollama JSON解析失败，返回的数据格式不正确")
        return {"success": False, "error": "JSON解析失败"}
        
    except requests.exceptions.ConnectionError:
        logger.error("Ollama 连接失败，请确保 Ollama 服务正在运行")
        return {"success": False, "error": "Ollama 连接失败"}
    except requests.exceptions.Timeout:
        logger.error(f"Ollama 请求超时（{OLLAMA_TIMEOUT}秒）")
        return {"success": False, "error": "请求超时"}
    except Exception as e:
        logger.error(f"Ollama 调用失败: {str(e)}")
        return {"success": False, "error": str(e)}


def extract_json_from_response(content: str) -> Dict[str, Any]:
    """
    从模型返回的内容中提取JSON
    
    Args:
        content: 模型生成的文本内容
        
    Returns:
        Dict[str, Any]: 解析后的JSON数据，失败返回None
    """
    try:
        # 方法1：直接尝试解析整个内容
        try:
            data = json.loads(content)
            if "resonant_phrases" in data:
                return data
        except json.JSONDecodeError:
            pass
        
        # 方法2：查找JSON块（可能在markdown代码块中）
        json_pattern = r'```(?:json)?\s*([\s\S]*?)```'
        matches = re.findall(json_pattern, content)
        for match in matches:
            try:
                data = json.loads(match.strip())
                if "resonant_phrases" in data:
                    return data
            except json.JSONDecodeError:
                continue
        
        # 方法3：查找第一个 { 和最后一个 }
        json_start = content.find('{')
        json_end = content.rfind('}') + 1
        if json_start != -1 and json_end > json_start:
            json_str = content[json_start:json_end]
            data = json.loads(json_str)
            if "resonant_phrases" in data:
                return data
        
        return None
        
    except Exception as e:
        logger.error(f"JSON提取失败: {str(e)}")
        return None


def format_phrases(data: Dict[str, Any]) -> list:
    """
    格式化和验证金句数据
    
    Args:
        data: 包含 resonant_phrases 的字典
        
    Returns:
        list: 格式化后的金句列表
    """
    phrases = data.get("resonant_phrases", [])
    
    if not isinstance(phrases, list):
        return []
    
    formatted = []
    for i, p in enumerate(phrases[:10]):
        if not isinstance(p, dict):
            continue
            
        phrase = p.get("phrase", "").strip()
        if not phrase:
            continue
        
        formatted.append({
            "id": i + 1,
            "phrase": phrase,
            "source": p.get("source", "佚名"),
            "emotion_coordinates": p.get("emotion_coordinates", ""),
            "reason_for_selection": p.get("reason_for_selection", "")
        })
    
    return formatted


def check_ollama_available() -> bool:
    """
    检查 Ollama 服务是否可用
    
    Returns:
        bool: 服务是否可用
    """
    try:
        response = requests.get(
            f"{OLLAMA_BASE_URL}/api/tags",
            timeout=5
        )
        response.raise_for_status()
        
        # 检查模型是否存在
        data = response.json()
        models = data.get("models", [])
        model_names = [m.get("name", "") for m in models]
        
        if OLLAMA_MODEL in model_names:
            logger.info(f"Ollama 服务可用，模型 {OLLAMA_MODEL} 已安装")
            return True
        else:
            logger.warning(f"Ollama 服务可用，但模型 {OLLAMA_MODEL} 未安装")
            logger.info(f"可用模型: {', '.join(model_names)}")
            return False
            
    except Exception as e:
        logger.warning(f"Ollama 服务不可用: {str(e)}")
        return False


if __name__ == "__main__":
    # 测试代码
    logging.basicConfig(level=logging.INFO)
    
    print("检查 Ollama 服务...")
    if check_ollama_available():
        print("\n生成金句...")
        result = generate_phrases_from_ollama()
        
        if result["success"]:
            print(f"\n成功获取 {result['data']['total_count']} 条金句")
            print(f"数据源: {result['data']['source']}")
            print("\n示例金句:")
            for i, phrase in enumerate(result['data']['resonant_phrases'][:3], 1):
                print(f"{i}. {phrase['phrase']}")
                print(f"   出处: {phrase['source']}")
                print(f"   情感: {phrase['emotion_coordinates']}")
                print()
        else:
            print(f"\n失败: {result.get('error', '未知错误')}")
    else:
        print("Ollama 服务不可用")
