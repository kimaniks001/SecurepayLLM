type Question={ask?:boolean;blocksSetUp?:boolean;reason?:string|null;openPointIds?:string[]};
type Point={id:string;topic?:string|null};
export declare function formationQuestionExplanation(question:Question|null|undefined,openPoints?:Point[]):string|null;
