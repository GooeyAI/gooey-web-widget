import { useSystemContext } from "src/contexts/hooks";
import { FullSourcePreview } from "src/widgets/copilot/components/Messages/Sources";

const Link = (props: any) => {
  const { layoutController, config } = useSystemContext();

  const handleClick = (e: React.MouseEvent) => {
    // let the browser handle new tab / new window / download clicks
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (
      (config?.enableSourcePreview !== undefined &&
        !config?.enableSourcePreview) ||
      props?.data?.url?.includes("composio.dev")
    ) {
      return;
    }
    e.preventDefault();
    layoutController?.toggleSecondaryDrawer?.(() => (
      <FullSourcePreview
        data={props?.data}
        layoutController={layoutController}
      />
    ));
  };

  return (
    <a
      href={props?.data?.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={handleClick}
      style={{
        color: props.configColor,
        textDecorationColor: props.configColor,
      }}
      className="gooey-link cr-pointer"
    >
      {props.children}
    </a>
  );
};

export default Link;
