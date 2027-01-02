import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";

export default function useQueryParameters() {
  const [searchParamsDefault, setSearchParamsDefault] = useSearchParams();

  function convertRawParameters(parameter) {
    if (parameter === "true") return true;
    else if (parameter === "false") return false;
    else return parameter;
  }

  function objectifyParameters(parameters) {
    return Object.fromEntries(parameters.entries());
  }

  function sanitizeParameters(parameters) {
    const sanitizedParameters = {};

    for (const key in parameters) {
      const value = parameters[key];
      sanitizedParameters[key] = convertRawParameters(value);
    }

    return sanitizedParameters;
  }

  function setParameters(newParameters) {
    setSearchParamsDefault(sanitizeParameters(newParameters));
  }

  // NOTE: keep the same object until the url changes, so it can be used as a dependency.
  const parameters = useMemo(
    () => sanitizeParameters(objectifyParameters(searchParamsDefault)),
    [searchParamsDefault],
  );

  return [parameters, setParameters];
}
