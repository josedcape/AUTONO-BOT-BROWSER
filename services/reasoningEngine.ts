import { ai, TEXT_MODEL } from './gemini';
import { ExecutionPlan, ExecutionStep, VisualAnalysis } from '../types';
import { VisualRecognition } from './visualRecognition';

export type AIProvider = 'Google';

/**
 * ReasoningEngine - Motor de razonamiento para flujos complejos
 */
export class ReasoningEngine {

  /**
   * Genera un plan de ejecución estructurado basado en la intención del usuario.
   */
  async generateExecutionPlan(userMessage: string, provider: AIProvider = 'Google'): Promise<ExecutionPlan> {
    console.log(`🧠 ReasoningEngine (${provider}): Planning for:`, userMessage);
    
    // 1. Escaneo Visual Preliminar (Contexto - Simulado por seguridad)
    const visualContext = await VisualRecognition.analyzePageStructure();

    const planningPrompt = `
Eres el núcleo de navegación de un navegador web autónomo.
INSTRUCCIÓN DEL USUARIO: "${userMessage}"

CONTEXTO TÉCNICO CRÍTICO:
Estás operando en un entorno web con seguridad "Same-Origin Policy".
NO PUEDES HACER CLIC FÍSICO en botones ni ESCRIBIR en campos de texto dentro de iframes externos (Google, Amazon, etc.).

TU MISIÓN:
Convertir la intención del usuario en NAVEGACIONES URL PURAS Y REALES.

REGLAS DE EJECUCIÓN:
1.  **PROHIBIDO SIMULAR:** No uses acciones 'type' ni 'click' para intentar interactuar con la UI externa. Fallarán o serán falsas.
2.  **SOLUCIÓN - URL HACKING:**
    *   Si el usuario quiere buscar en Google: NO escribas en la caja. Navega a \`https://google.com/search?q=QUERY\`.
    *   Si el usuario quiere buscar en YouTube: Navega a \`https://youtube.com/results?search_query=QUERY\`.
    *   Si el usuario quiere ir a una sección: Adivina la URL directa (ej. \`/contact\`, \`/services\`).
3.  **EXTRACCIÓN DE DATOS:**
    *   Como no puedes leer el iframe por seguridad, si el usuario pide un reporte, debes GENERARLO basado en tu propio conocimiento de IA sobre ese sitio y usar la acción 'extract'.

FORMATO DE PASOS PERMITIDOS:
*   \`navigate\`: ÚNICA forma de cambiar de página. El \`target\` debe ser una URL válida y completa.
*   \`extract\`: Para mostrar información al usuario en el chat.
*   \`wait\`: Solo si es estrictamente necesario para dar tiempo de carga (máx 2000ms).

ESQUEMA JSON OBLIGATORIO:
{
  "goal": "Resumen técnico",
  "estimatedSteps": number,
  "requiresUserInput": boolean,
  "steps": [
    {
      "id": 1,
      "action": "navigate", 
      "target": "URL_REAL_CALCULADA",
      "description": "Navegando directamente a...",
      "status": "pending"
    }
  ],
  "completionCriteria": "Condición de éxito"
}
`;

    try {
      // Google Gemini
      const response = await ai.models.generateContent({
        model: TEXT_MODEL,
        contents: planningPrompt,
        config: {
            responseMimeType: "application/json"
        }
      });
      const planText = response.text || "{}";
      const plan = JSON.parse(planText) as ExecutionPlan;
      
      // Add status 'pending' to all steps locally
      if (plan.steps) {
        plan.steps = plan.steps.map(s => ({ ...s, status: 'pending' }));
      } else {
        throw new Error("Plan inválido generado");
      }
      
      return plan;

    } catch (error) {
      console.error("Reasoning Error:", error);
      // Fallback plan manual
      return {
        goal: "Ejecución directa (Fallback)",
        estimatedSteps: 1,
        requiresUserInput: false,
        steps: [
            {
                id: 1,
                action: 'navigate',
                target: userMessage.includes('http') ? userMessage : `https://www.google.com/search?q=${encodeURIComponent(userMessage)}`,
                description: `Navegando al destino solicitado`,
                status: 'pending'
            }
        ],
        completionCriteria: "Navegación iniciada"
      };
    }
  }

  /**
   * Ejecuta un paso
   */
  async executeStep(step: ExecutionStep, onUpdate: (log: string) => void): Promise<boolean> {
    onUpdate(`Iniciando: ${step.description}`);
    
    // Eliminados los tiempos de espera artificiales para simulación de escritura/mouse.
    // La ejecución ahora es tan rápida como el navegador permita cargar la URL.

    if (step.action === 'wait') {
        const waitTime = parseInt(step.target) || 1000;
        await new Promise(resolve => setTimeout(resolve, waitTime));
    } else if (step.action === 'extract') {
        // Breve pausa para efecto de procesamiento de datos, pero mucho más rápido
        onUpdate(`Analizando datos...`);
        await new Promise(resolve => setTimeout(resolve, 500));
    } else {
        // Navegación casi instantánea (pequeño buffer para UI update)
        await new Promise(resolve => setTimeout(resolve, 200));
    }

    return true;
  }
}