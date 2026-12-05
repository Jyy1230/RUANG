import { ArrowRight, Box, Download, Upload } from "lucide-react";
export function ImportGuide() {
  return (
    <section className="import-guide" aria-labelledby="import-guide-title">
      <h2 id="import-guide-title" className="text-small font-semibold">
        How it works
      </h2>
      <ol className="import-process">
        {[
          { Icon: Box, text: "Generate on Hi3D" },
          { Icon: Download, text: "Download GLB" },
          { Icon: Upload, text: "Import to RUANG" },
        ].map(({ Icon, text }, index) => (
          <li key={text}>
            <span className="import-step-number">
              <span className="sr-only">Step </span>
              {index + 1}
            </span>
            <Icon size={21} aria-hidden="true" />
            <span>{text}</span>
            {index < 2 && (
              <ArrowRight
                className="import-step-connector"
                size={14}
                aria-hidden="true"
              />
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}
