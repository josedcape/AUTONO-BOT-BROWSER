
import { VisualAnalysis } from '../types';

/**
 * VisualRecognition Service
 * Adapta la lógica de detección visual para ejecutarse en el navegador.
 */
export class VisualRecognition {
  
  static async analyzePageStructure(): Promise<VisualAnalysis> {
    // En un entorno real con Puppeteer, esto se inyectaría en la página.
    // Aquí simulamos el análisis sobre el documento actual o retornamos datos simulados
    // si estamos en un iframe cross-origin (por seguridad del navegador).
    
    console.log("⚡ VisualRecognition: Scanning page structure...");

    try {
      return {
        forms: this.detectForms(),
        carousels: this.detectCarousels(),
        scrollableAreas: this.detectScrollableAreas(),
        modals: this.detectModals(),
        interactiveElements: this.detectInteractiveElements(),
        loadingState: document.readyState !== 'complete',
        captcha: !!document.querySelector('iframe[src*="recaptcha"]')
      };
    } catch (e) {
      console.warn("Visual scan limited due to DOM restrictions", e);
      return {
        forms: [], carousels: [], scrollableAreas: [], modals: [],
        interactiveElements: { buttons: [], links: [], inputs: [] },
        loadingState: false, captcha: false
      };
    }
  }

  private static detectForms() {
    const forms: any[] = [];
    document.querySelectorAll('form').forEach((form, index) => {
      forms.push({
        index,
        id: form.id,
        action: form.action,
        fields: form.querySelectorAll('input, textarea, select').length
      });
    });
    return forms;
  }

  private static detectCarousels() {
    const carousels: any[] = [];
    const selectors = ['[class*="carousel"]', '[class*="slider"]', '[class*="swiper"]'];
    selectors.forEach(sel => {
      document.querySelectorAll(sel).forEach(el => {
        carousels.push({ selector: sel, type: 'detected' });
      });
    });
    return carousels;
  }

  private static detectScrollableAreas() {
    const scrollables: any[] = [];
    // Basic check for document scroll
    if (document.documentElement.scrollHeight > window.innerHeight) {
        scrollables.push({ type: 'page', vertical: true });
    }
    return scrollables;
  }

  private static detectModals() {
    const modals: any[] = [];
    const selectors = ['[role="dialog"]', '[class*="modal"]', '[class*="popup"]'];
    selectors.forEach(sel => {
        const el = document.querySelector(sel);
        if (el) modals.push({ selector: sel, visible: true });
    });
    return modals;
  }

  private static detectInteractiveElements() {
    return {
      buttons: Array.from(document.querySelectorAll('button')).map(b => ({ text: b.innerText })),
      links: Array.from(document.querySelectorAll('a')).map(a => ({ text: a.innerText, href: a.href })),
      inputs: Array.from(document.querySelectorAll('input')).map(i => ({ type: i.type, placeholder: i.placeholder }))
    };
  }
}