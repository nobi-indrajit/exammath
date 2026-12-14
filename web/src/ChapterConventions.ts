export type ChapterConvention={bn:string;en:string};
const notes:Partial<Record<string,ChapterConvention>>={
 'Simple & compound interest':{bn:'প্রতিটি প্রশ্নে যেমন বলা আছে, তেমনই সরল বা চক্রবৃদ্ধি সুদ ধরো।',en:'Use simple or compound interest as stated in each question.'},
};
export const conventionFor=(chapter:string)=>notes[chapter]??null;
