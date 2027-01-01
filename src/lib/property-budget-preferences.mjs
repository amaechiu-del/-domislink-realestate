import {createAdoptionEngine} from './shared-adoption/adoption.mjs';
import {createPreferenceController} from './shared-adoption/preferences.mjs';
import {createTranslator} from './shared-adoption/locales.mjs';

export const BUDGET_PREFS_KEY='domislink.property.budget-preferences.v1';
export const LANGUAGES=Object.freeze([{id:'en',name:'English'},{id:'fr',name:'Français'},{id:'es',name:'Español'}]);
export const CURRENCIES=Object.freeze(['NGN','USD','EUR','GBP','AED','GHS','KES','ZAR','INR','CAD','AUD','JPY','CHF','CNY','SDG']);
const engine=createAdoptionEngine({supportedLocales:LANGUAGES.map(x=>x.id),defaultLocale:'en',supportedCurrencies:CURRENCIES,defaultCurrency:'NGN'});
export const DEFAULT_BUDGET_SELECTION=engine.resolve();

const messages={
 en:{title:'Plan your move or purchase',open:'Open budget planner',advertised:'Advertised price (unchanged): {amount}.',intro:'Enter your own agreed amounts in one planning currency, not converted amounts. Rental periods and fees are not assumed. Nothing is paid; budget inputs are not saved.',language:'Planner language',currency:'Planning currency',currencyNote:'Changing currency never converts prices. Reset entered amounts before changing currency.',saved:'Language and currency choices are saved on this device only.',session:'Device storage is unavailable; choices last for this session only.',agreed:'Agreed price or rent due now',deposit:'Additional refundable deposit',fees:'Other agreed fees',moving:'Moving or setup costs',reserve:'Extra reserve',available:'My available budget (optional)',required:'Estimated amount required: {amount}',remaining:'Budget remaining: {amount}',shortfall:'Budget shortfall: {amount}',invalid:'Enter a whole agreed amount; use non-negative whole amounts.',reset:'Reset budget',close:'Close planner'},
 fr:{title:'Planifiez votre déménagement ou achat',open:'Ouvrir le calculateur de budget',advertised:'Prix annoncé (inchangé) : {amount}.',intro:'Saisissez vos propres montants convenus dans une seule devise de planification, sans conversion. Les périodes de location et frais ne sont pas présumés. Aucun paiement ; les montants saisis ne sont pas enregistrés.',language:'Langue du calculateur',currency:'Devise de planification',currencyNote:'Changer la devise ne convertit aucun prix. Réinitialisez les montants saisis avant de changer de devise.',saved:'Les choix de langue et de devise restent sur cet appareil uniquement.',session:'Stockage indisponible ; les choix sont conservés uniquement pour cette session.',agreed:'Prix convenu ou loyer dû maintenant',deposit:'Dépôt remboursable supplémentaire',fees:'Autres frais convenus',moving:'Frais de déménagement ou d’installation',reserve:'Réserve supplémentaire',available:'Mon budget disponible (facultatif)',required:'Montant estimé nécessaire : {amount}',remaining:'Budget restant : {amount}',shortfall:'Montant manquant : {amount}',invalid:'Saisissez un montant convenu entier, avec des montants entiers non négatifs.',reset:'Réinitialiser le budget',close:'Fermer le calculateur'},
 es:{title:'Planifique su mudanza o compra',open:'Abrir la calculadora de presupuesto',advertised:'Precio anunciado (sin cambios): {amount}.',intro:'Introduzca sus propios importes acordados en una sola moneda de planificación, sin conversión. No se presuponen plazos de alquiler ni comisiones. No se realiza ningún pago ni se guardan los importes.',language:'Idioma de la calculadora',currency:'Moneda de planificación',currencyNote:'Cambiar la moneda no convierte ningún precio. Restablezca los importes introducidos antes de cambiar de moneda.',saved:'Las preferencias de idioma y moneda se guardan solo en este dispositivo.',session:'El almacenamiento no está disponible; las preferencias duran solo esta sesión.',agreed:'Precio acordado o alquiler a pagar ahora',deposit:'Depósito reembolsable adicional',fees:'Otras comisiones acordadas',moving:'Gastos de mudanza o instalación',reserve:'Reserva adicional',available:'Mi presupuesto disponible (opcional)',required:'Importe estimado necesario: {amount}',remaining:'Presupuesto restante: {amount}',shortfall:'Déficit de presupuesto: {amount}',invalid:'Introduzca un importe acordado entero; utilice importes enteros no negativos.',reset:'Restablecer presupuesto',close:'Cerrar calculadora'}
};
export function budgetTranslator(locale){return createTranslator({messages:messages[locale]??messages.en,fallbackMessages:messages.en})}
export function formatBudgetAmount(amount,selection){
 if(!Number.isSafeInteger(amount)||amount<0||!CURRENCIES.includes(selection.currency))throw new TypeError('Invalid whole planning amount');
 return new Intl.NumberFormat(selection.locale,{style:'currency',currency:selection.currency,currencyDisplay:'code',minimumFractionDigits:0,maximumFractionDigits:0}).format(amount);
}
function sanitized(value){
 if(!value||typeof value!=='object'||Array.isArray(value))return {};
 const result={};
 if(LANGUAGES.some(x=>x.id===value.locale))result.locale=value.locale;
 if(CURRENCIES.includes(value.currency))result.currency=value.currency;
 return result;
}
/** Anonymous device-local adapter. Only preferences are persisted, no budget values or identity. */
export function createBudgetPreferences(storage,browserLanguages=[]){
 let memory={},persistent=!!storage;
 const readPreferences=async()=>{
  if(persistent){try{memory=sanitized(JSON.parse(storage.getItem(BUDGET_PREFS_KEY)||'{}'))}catch{persistent=false}}
  return {...memory};
 };
 const writePreferences=async value=>{
  memory=sanitized(value);
  if(persistent){try{storage.setItem(BUDGET_PREFS_KEY,JSON.stringify(memory))}catch{persistent=false}}
 };
 const controller=createPreferenceController({adoptionEngine:engine,readPreferences,writePreferences,context:{acceptLanguage:browserLanguages.filter(x=>typeof x==='string').slice(0,10).join(',')}});
 return {controller,isPersistent:()=>persistent};
}
