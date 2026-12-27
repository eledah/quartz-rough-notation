import { QuartzTransformerPlugin } from '@quartz-community/types';

interface Labels {
    authorLabel: string;
    noteLabel: string;
    backLabel: string;
}

declare const RoughNotation: QuartzTransformerPlugin<Partial<Labels>>;

export { RoughNotation };
