import type { SVGProps } from "react";

export default function SearchIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      height="16"
      viewBox="0 0 16 16"
      width="16"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <g clipPath="url(#clip0_535_2851)">
        <path
          d="M9.30174 10.5294C8.44352 11.1406 7.39362 11.5 6.25977 11.5C3.36027 11.5 1.00977 9.1495 1.00977 6.25C1.00977 3.35051 3.36027 1 6.25977 1C9.15926 1 11.5098 3.35051 11.5098 6.25C11.5098 7.38385 11.1503 8.43375 10.5392 9.29197L14.7535 13.5063C15.0952 13.848 15.0952 14.402 14.7535 14.7437C14.4118 15.0854 13.8578 15.0854 13.516 14.7437L9.30174 10.5294ZM9.75977 6.25C9.75977 4.31701 8.19276 2.75 6.25977 2.75C4.32677 2.75 2.75977 4.31701 2.75977 6.25C2.75977 8.183 4.32677 9.75001 6.25977 9.75001C8.19276 9.75001 9.75977 8.183 9.75977 6.25Z"
          fill="currentColor"
          fillOpacity="0.25"
        />
      </g>
      <defs>
        <clipPath id="clip0_535_2851">
          <rect fill="white" height="15.9983" width="15.9983" />
        </clipPath>
      </defs>
    </svg>
  );
}
