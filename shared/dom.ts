// A tiny element builder, so screens read as a tree instead of a run of
// createElement calls.

type Child = Node | string | null | false | undefined;

type Props = {
    class?: string;
    attrs?: Record<string, string | boolean>;
    style?: Record<string, string>;
    on?: { [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void };
};

export const h = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    props: Props = {},
    ...children: Child[]
): HTMLElementTagNameMap[K] => {
    const el = document.createElement(tag);

    if (props.class) el.className = props.class;
    Object.entries(props.attrs ?? {}).forEach(([name, value]) => {
        if (value === false) return;
        el.setAttribute(name, value === true ? "" : value);
    });
    Object.entries(props.style ?? {}).forEach(([name, value]) =>
        el.style.setProperty(name, value)
    );
    Object.entries(props.on ?? {}).forEach(([type, handler]) =>
        el.addEventListener(type, handler as EventListener)
    );
    children.forEach((child) => {
        if (child) el.append(child);
    });

    return el;
};
