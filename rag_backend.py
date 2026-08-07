# -*- coding: utf-8 -*-
"""
RAG Backend Agnóstico para o BoxInBox / Portal de Arquitetura
Desenvolvido com FastAPI para integração direta e agnóstica de LLMs.

Como executar localmente:
1. Instale as dependências:
   pip install fastapi uvicorn pydantic requests google-genai openai

2. Execute o servidor:
   uvicorn rag_backend:app --reload --host 0.0.0.0 --port 8000

3. Configure no Portal:
   - Endpoint RAG: http://localhost:8000/api/chat
   - Headers Customizados (opcional): { "X-API-Key": "sua-chave-secreta" }
"""

import os
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(
    title="BoxInBox RAG Python Backend",
    description="Servidor RAG Agnóstico para responder dúvidas do portal de arquitetura de sistemas",
    version="1.0.0"
)

# Configuração de CORS - Essencial para que o Portal (React) consiga se comunicar com este backend local
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Permite requisições de qualquer origem (ideal para dev)
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Schemas de Dados Pydantic ---

class MessageItem(BaseModel):
    role: str
    content: str

class SystemTool(BaseModel):
    id: str
    name: str
    description: str
    categoryId: str
    website: Optional[str] = None
    tagIds: Optional[List[str]] = None
    stars: Optional[int] = None

class UseCase(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    mermaidCode: Optional[str] = None
    imageUrl: Optional[str] = None

class Group(BaseModel):
    id: str
    title: str
    description: Optional[str] = None

class Category(BaseModel):
    id: str
    title: str
    groupId: str

class Tag(BaseModel):
    id: str
    name: str

class PortalContext(BaseModel):
    settings: Dict[str, Any]
    groups: List[Group]
    categories: List[Category]
    tools: List[SystemTool]
    tags: List[Tag]
    useCases: List[UseCase]

class ChatRequest(BaseModel):
    message: str
    history: List[MessageItem]
    context: PortalContext

class ChatResponse(BaseModel):
    response: str
    strategy: str # Identifica se usou IA Real ou Mock Local de fallback

# --- Mecanismo Auxiliar de Busca e Prompt (RAG) ---

def perform_simple_semantic_rag(query: str, context: PortalContext) -> str:
    """
    Função auxiliar para filtrar e indexar o contexto bruto do portal 
    que é enviado dinamicamente a cada pergunta.
    Retorna uma string formatada contendo apenas as partes relevantes da arquitetura.
    """
    q = query.lower()
    relevant_tools = []
    relevant_use_cases = []
    
    # 1. Filtra sistemas que correspondam às palavras-chave da busca
    for tool in context.tools:
        if q in tool.name.lower() or q in tool.description.lower():
            relevant_tools.append(tool)
            
    # 2. Filtra Casos de Uso que correspondam
    for uc in context.useCases:
        if q in uc.title.lower() or (uc.description and q in uc.description.lower()):
            relevant_use_cases.append(uc)
            
    # Se a busca for genérica ou não trouxer resultados específicos, inclui um resumo geral
    if not relevant_tools and not relevant_use_cases:
        relevant_tools = context.tools[:8] # Retorna os 8 primeiros sistemas padrão como contexto de ancoragem
        relevant_use_cases = context.useCases[:3]

    # Constrói o bloco de contexto de conhecimento (Knowledge Base)
    kb = "=== CONTEXTO DA ARQUITETURA SINCRONIZADA DO PORTAL ===\n"
    
    kb += f"Nome do Projeto: {context.settings.get('projectName', 'Portal de Arquitetura')}\n\n"
    
    kb += "--- GRUPOS E CAMADAS DE SISTEMAS ---\n"
    for group in context.groups:
        kb += f"- Grupo: {group.title} ({group.description or 'Sem descrição'})\n"
        
    kb += "\n--- SISTEMAS E FERRAMENTAS RELEVANTES ENCONTRADAS ---\n"
    for tool in relevant_tools:
        # Resolve categoria
        cat_name = "Não categorizado"
        for cat in context.categories:
            if cat.id == tool.categoryId:
                cat_name = cat.title
                break
                
        # Resolve tags
        tags_names = []
        if tool.tagIds:
            for tag_id in tool.tagIds:
                for tag in context.tags:
                    if tag.id == tag_id:
                        tags_names.append(tag.name)
                        
        kb += f"• Nome do Sistema: {tool.name}\n"
        kb += f"  Categoria: {cat_name}\n"
        kb += f"  Descrição: {tool.description}\n"
        if tags_names:
            kb += f"  Atributos/Tags: {', '.join(tags_names)}\n"
        if tool.website:
            kb += f"  Link: {tool.website}\n"
        kb += "\n"
        
    if relevant_use_cases:
        kb += "--- CASOS DE USO E FLUXOS DE NEGÓCIO RELEVANTES ---\n"
        for uc in relevant_use_cases:
            kb += f"• Caso de Uso: {uc.title}\n"
            kb += f"  Descrição/Passos: {uc.description or 'Sem descrição'}\n"
            if uc.mermaidCode:
                kb += "  [Possui Diagrama Mermaid C4 Associado]\n"
            kb += "\n"
            
    return kb

# --- Endpoints de API ---

@app.get("/")
def read_root():
    return {
        "status": "online",
        "message": "BoxInBox RAG Python Backend rodando com sucesso!",
        "integration_endpoints": ["POST /api/chat"]
    }

@app.post("/api/chat", response_model=ChatResponse)
async def chat_endpoint(request: ChatRequest, x_api_key: Optional[str] = Header(None)):
    """
    Endpoint principal para processar as perguntas do chat.
    Utiliza as informações brutas enviadas pelo front-end para injetar contexto (RAG).
    """
    
    # 1. Validação de Header Customizado (Opcional, configurável no front-end)
    # Se você quiser proteger seu RAG com chaves privadas:
    # if x_api_key != "sua-chave-esperada":
    #     raise HTTPException(status_code=401, detail="X-API-Key inválida ou ausente")

    user_query = request.message
    
    # 2. Executa RAG semântico nos dados sincronizados
    context_data = perform_simple_semantic_rag(user_query, request.context)
    
    # 3. Define o Prompt do Sistema (System Instructions) para guiar o comportamento da IA
    system_instruction = (
        "Você é o Arquiteto de Software Principal do portal BoxInBox.\n"
        "Seu papel é responder dúvidas de desenvolvedores, gerentes de produto e diretores de engenharia "
        "com base EXCLUSIVAMENTE nos dados técnicos fornecidos no contexto RAG abaixo.\n\n"
        "Diretrizes:\n"
        "1. Seja altamente técnico, preciso e estruturado.\n"
        "2. Use formatação Markdown rica (tabelas, listas em tópicos, negrito) para deixar a visualização legível.\n"
        "3. Se as informações sobre um sistema específico não constarem no contexto fornecido, admita que ela não "
        "foi mapeada no portal BoxInBox e sugira ao usuário adicioná-la no painel administrativo.\n"
        "4. Nunca invente dados que não estejam descritos explicitamente no contexto.\n"
    )

    # 4. Tenta invocar um LLM real se as chaves estiverem presentes no Ambiente local
    
    # Opção A: Google Gemini API (Nova SDK @google/genai)
    if os.environ.get("GEMINI_API_KEY"):
        try:
            from google import genai
            from google.genai import types
            
            client = genai.Client()
            
            # Monta histórico de mensagens no formato correto para a SDK
            contents = []
            for h in request.history:
                contents.append(
                    types.Content(
                        role="user" if h.role == "user" else "model",
                        parts=[types.Part.from_text(text=h.content)]
                    )
                )
                
            # Adiciona a mensagem atual instruindo o RAG
            prompt_full = f"{context_data}\n\nPergunta do Usuário: {user_query}"
            contents.append(
                types.Content(
                    role="user",
                    parts=[types.Part.from_text(text=prompt_full)]
                )
            )
            
            response = client.models.generate_content(
                model='gemini-2.5-flash',
                contents=contents,
                config=types.GenerateContentConfig(
                    system_instruction=system_instruction,
                    temperature=0.3
                )
            )
            
            return ChatResponse(
                response=response.text,
                strategy="gemini-2.5-flash-rag"
            )
            
        except Exception as e:
            print(f"Erro ao chamar a API do Gemini: {e}")
            # Se falhar, tenta o próximo ou retorna erro descritivo

    # Opção B: OpenAI GPT API
    elif os.environ.get("OPENAI_API_KEY"):
        try:
            from openai import OpenAI
            client = OpenAI()
            
            messages = [{"role": "system", "content": f"{system_instruction}\n\nContexto atual:\n{context_data}"}]
            
            # Adiciona histórico
            for h in request.history:
                messages.append({"role": "user" if h.role == "user" else "assistant", "content": h.content})
                
            # Adiciona nova pergunta
            messages.append({"role": "user", "content": user_query})
            
            completion = client.chat.completions.create(
                model="gpt-4o-mini",
                messages=messages,
                temperature=0.3
            )
            
            return ChatResponse(
                response=completion.choices[0].message.content,
                strategy="gpt-4o-mini-rag"
            )
            
        except Exception as e:
            print(f"Erro ao chamar a API da OpenAI: {e}")

    # 5. Fallback Inteligente Local (Simulação se nenhum LLM estiver configurado)
    # Isso garante que o backend responda de imediato mesmo sem credenciais injetadas.
    fallback_response = (
        f"### 🤖 Resposta Simulação RAG (Local Python Backend)\n\n"
        f"Recebi sua pergunta: *\"{user_query}\"*\n\n"
        f"O servidor Python RAG recebeu o payload de dados completo contendo **{len(request.context.tools)} sistemas** "
        f"e **{len(request.context.useCases)} Casos de Uso**.\n\n"
        f"**Para ativar as respostas reais da IA:**\n"
        f"Defina a variável de ambiente `GEMINI_API_KEY` ou `OPENAI_API_KEY` antes de iniciar o uvicorn:\n"
        f"```bash\n"
        f"export GEMINI_API_KEY=\"sua-chave-aqui\"\n"
        f"uvicorn rag_backend:app --reload\n"
        f"```\n\n"
        f"--- \n"
        f"#### 🔍 Visualização do Contexto Filtrado pela Função de Busca Semântica em Python:\n"
        f"Este foi o conhecimento filtrado que passei para a IA responder sua pergunta:\n\n"
        f"```text\n"
        f"{context_data}\n"
        f"```"
    )
    
    return ChatResponse(
        response=fallback_response,
        strategy="local-fallback-simulation"
    )
