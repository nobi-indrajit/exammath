export const examSources={
 wbpsc:'https://psc.wb.gov.in/Download?param1=Clerkship2024-SchemeSyllabus.pdf&param2=advertisement',
 rrb:'https://www.rrbcdg.gov.in/uploads/2024/05-NTPCG/Detailed%20CEN%2005-2024%20NTPC.pdf'
} as const;
export type ExamPractice='all'|keyof typeof examSources;
const core=['Number system','LCM & HCF','Fractions & decimals','Simplification','Percentage','Ratio & proportion','Average','Profit & loss','Speed, time & distance'];
const rrbExtra=['Mensuration','Time & work','Simple & compound interest','Algebra','Geometry','Trigonometry','Statistics'];
export function examPool<T extends {id:string;chapter:string}>(bank:T[],exam:ExamPractice){
 if(exam==='all')return bank;
 return bank.filter(q=>exam==='rrb'?(core.includes(q.chapter)&&q.chapter!=='Average')||rrbExtra.includes(q.chapter):core.includes(q.chapter)||q.chapter==='Partnership'||(q.chapter==='Mensuration'&&/(?:rectangle-area-40-25|square-perimeter-to-area)$/.test(q.id))||(q.chapter==='Simple & compound interest'&&/^fresh-simple-interest-[bemhx]1-simple-interest-(?:si|rate|time|doubling|from-amount|rate-gap|split|equal-si|rate-change|rate-from-two-amounts|unequal-payments|two-conditions|rate-equals-time|two-terms|unpaid-year)$/.test(q.id)));
}
