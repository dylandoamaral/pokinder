import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from "@tanstack/react-table";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";

import { useAuthentication } from "../../hook/useAuthentication";
import useReferenceProposals from "../../hook/useReferenceProposals";
import useToggle from "../../hook/useToggle";

import { getDaenaLink } from "../../utils/website";

import Button, { VARIANT_FILLED_BACKGROUND } from "../../component/atom/Button/Button";
import Heading from "../../component/atom/Heading/Heading";
import Loader from "../../component/atom/Loader/Loader";
import Sprite from "../../component/atom/Sprite/Sprite";
import Page from "../../component/organism/Page/Page";

import NotFound from "../NotFound/NotFound";
import styles from "./Admin.module.css";
import AdminAcceptReferenceProposalModal from "./AdminAcceptReferenceProposalModal";
import AdminRefuseReferenceProposalModal from "./AdminRefuseReferenceProposalModal";

const REFERENCE_PROPOSAL_LIMIT = 100;
const PENDING_STATUSES = [0];

function Admin() {
  const { t } = useTranslation();
  const { isAdmin } = useAuthentication();

  const [showAdminAcceptReferenceProposalModal, toggleAdminAcceptReferenceProposalModal] =
    useToggle();
  const [showAdminRefuseReferenceProposalModal, toggleAdminRefuseReferenceProposalModal] =
    useToggle();

  const [focusedProposal, setFocusedProposal] = useState();

  const columns = useMemo(() => {
    const columnHelper = createColumnHelper();

    return [
      columnHelper.accessor("fusion", {
        header: t("Fusion"),
        cell: (props) => (
          <div className={styles.rowSprite}>
            <Sprite
              filename={props.getValue().id}
              size={72}
              href={getDaenaLink(props.getValue().path)}
              type="fusion"
              alt={`Fusion sprite ${props.getValue().path}`}
            />
          </div>
        ),
      }),
      columnHelper.accessor("proposer.username", {
        header: t("Proposer"),
        cell: (props) => <div className={styles.rowText}>{props.getValue()}</div>,
      }),
      columnHelper.accessor("reference_name", {
        header: t("Reference"),
        cell: (props) => <div className={styles.rowText}>{props.getValue()}</div>,
      }),
      columnHelper.accessor("reference_family_name", {
        header: t("Reference family"),
        cell: (props) => <div className={styles.rowText}>{props.getValue()}</div>,
      }),
      columnHelper.display({
        header: t("Actions"),
        cell: (props) => (
          <div className={styles.rowButtons}>
            <Button
              title={t("Accept")}
              variant={VARIANT_FILLED_BACKGROUND}
              onClick={() => {
                setFocusedProposal(props.row.original);
                toggleAdminAcceptReferenceProposalModal();
              }}
            />
            <Button
              title={t("Refuse")}
              variant={VARIANT_FILLED_BACKGROUND}
              onClick={() => {
                setFocusedProposal(props.row.original);
                toggleAdminRefuseReferenceProposalModal();
              }}
            />
          </div>
        ),
      }),
    ];
  }, [t, toggleAdminAcceptReferenceProposalModal, toggleAdminRefuseReferenceProposalModal]);

  const { proposals, refetch, isFetching, onScrollFinish } = useReferenceProposals({
    limit: REFERENCE_PROPOSAL_LIMIT,
    statuses: PENDING_STATUSES,
  });

  const table = useReactTable({
    columns: columns,
    data: proposals,
    getCoreRowModel: getCoreRowModel(),
  });

  if (!isAdmin) {
    return <NotFound />;
  }

  return (
    <>
      <Page
        name={t("Admin")}
        description="Review and manage community Pokémon fusion proposals."
        noindex
        overflow={"scroll"}
        onScrollFinish={onScrollFinish}
      >
        <Heading visuallyHidden>{t("Admin")}</Heading>
        <div className={styles.container}>
          <div className={styles.tableContainer}>
            <table className={styles.table}>
              <thead>
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th key={header.id} className={styles.th}>
                        {header.isPlaceholder
                          ? null
                          : flexRender(header.column.columnDef.header, header.getContext())}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody>
                {table.getRowModel().rows.map((row) => (
                  <tr key={row.id} className={styles.tr}>
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className={styles.td}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Loader loading={isFetching} />
        </div>
      </Page>
      <AdminAcceptReferenceProposalModal
        isVisible={showAdminAcceptReferenceProposalModal}
        onClose={toggleAdminAcceptReferenceProposalModal}
        referenceProposal={focusedProposal}
        refreshProposals={refetch}
      />
      <AdminRefuseReferenceProposalModal
        isVisible={showAdminRefuseReferenceProposalModal}
        onClose={toggleAdminRefuseReferenceProposalModal}
        referenceProposal={focusedProposal}
        refreshProposals={refetch}
      />
    </>
  );
}

export default Admin;
