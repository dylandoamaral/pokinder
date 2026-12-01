import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  FaCheck,
  FaCheckCircle,
  FaDna,
  FaLayerGroup,
  FaLink,
  FaPlus,
  FaRegCircle,
  FaTimes,
} from "react-icons/fa";
import { FaStar } from "react-icons/fa6";
import { useMutation, useQuery, useQueryClient } from "react-query";
import { Link, useLocation } from "react-router-dom";

import { useAuthentication } from "../../hook/useAuthentication";

import { addVote, getFusionDetail, getReferencePreviews } from "../../api/pokinder";

import { fusionUrl, parseFusionParameters, parseFusionPokemonIds } from "../../utils/fusion";
import { getName, getTypes } from "../../utils/pokemon";
import { getDaenaLink } from "../../utils/website";

import Loader from "../../component/atom/Loader/Loader";
import Sprite from "../../component/atom/Sprite/Sprite";
import Type from "../../component/atom/Type/Type";
import Page from "../../component/organism/Page/Page";
import ReferenceProposalModal from "../../component/organism/ReferenceProposalModal/ReferenceProposalModal";

import styles from "./Fusion.module.css";

function fusionName(fusion) {
  return getName(
    fusion.head_name,
    fusion.head_name_separator_index,
    fusion.body_name,
    fusion.body_name_separator_index,
  );
}

function CaughtStatus({ hasVoted, voteType, voteCreatedAt, showDetails = false }) {
  const { t, i18n } = useTranslation();
  const voteLabels = { 0: "Like", 1: "Dislike", 2: "Favorite" };
  const date = voteCreatedAt ? new Date(voteCreatedAt) : null;
  const hasDetails = date && !Number.isNaN(date.getTime()) && voteLabels[voteType] !== undefined;

  return (
    <span className={styles.status}>
      {hasVoted ? <FaCheckCircle aria-hidden="true" /> : <FaRegCircle aria-hidden="true" />}
      {t(hasVoted ? "Caught" : "Not caught")}
      {hasVoted && showDetails && (
        hasDetails ? (
          <>
            <span aria-hidden="true">·</span>
            <time dateTime={voteCreatedAt}>{date.toLocaleDateString(i18n.language)}</time>
            <span aria-hidden="true">·</span>
            <span>{t(voteLabels[voteType])}</span>
          </>
        ) : (
          <span>{t("Vote details unavailable")}</span>
        )
      )}
    </span>
  );
}

function VariantGroup({ title, variants }) {
  const { t } = useTranslation();
  if (variants.length === 0) return null;

  return (
    <div className={styles.variantGroup}>
      <h3>{t(title)}</h3>
      <div className={styles.variants}>
        {variants.map((variant) => (
          <Link
            key={variant.id}
            className={styles.variant}
            to={fusionUrl(variant.path, variant.id, variant.head_name, variant.body_name)}
          >
            <div className={styles.variantIllustration}>
              <Sprite filename={variant.id} href={null} size={120} type="fusion" alt="" />
            </div>
            <div className={styles.variantTitle}>
              <strong>{variant.path.replace(/\$$/, "")}</strong>
              {variant.is_removed && <span>{t("Legacy")}</span>}
            </div>
            {variant.has_voted && <CaughtStatus hasVoted />}
          </Link>
        ))}
      </div>
    </div>
  );
}

function ReferencePreview({ source, preview, loading }) {
  const { t } = useTranslation();
  const [failedPreview, setFailedPreview] = useState(null);

  return (
    <div className={styles.referencePreview}>
      {preview && failedPreview !== preview ? (
        <img
          src={preview}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedPreview(preview)}
        />
      ) : (
        <span>{t(source && loading ? "Loading preview" : "Preview unavailable")}</span>
      )}
    </div>
  );
}

function FusionContent({ data }) {
  const { t } = useTranslation();
  const { accountId } = useAuthentication();
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const { fusion, variants } = data;
  const previewIds = fusion.references.filter((reference) => reference.source).map((reference) => reference.id);
  const { data: previews, isLoading: previewsLoading } = useQuery(
    ["reference-previews", previewIds],
    () => getReferencePreviews(previewIds),
    { enabled: previewIds.length > 0, staleTime: import.meta.env.DEV ? 0 : 60 * 60 * 1000, retry: false },
  );
  const { mutate: vote, isLoading: isVoting } = useMutation(
    (voteType) => addVote(fusion.id, voteType),
    {
      onSuccess: () => queryClient.invalidateQueries(["fusion-detail", accountId]),
    },
  );
  const name = fusionName(fusion);
  const displayPath = fusion.is_removed ? fusion.path.replace(/\$$/, "") : fusion.path;
  const pathPokemonIds = parseFusionPokemonIds(fusion.path);
  const headPokedexId = fusion.head_pokedex_id ?? pathPokemonIds?.head;
  const bodyPokedexId = fusion.body_pokedex_id ?? pathPokemonIds?.body;
  const {
    like_count: likeCount,
    dislike_count: dislikeCount,
    favorite_count: favoriteCount,
  } = fusion;
  const hasVoteCounts = [likeCount, dislikeCount, favoriteCount].every(
    (count) => Number.isInteger(count) && count >= 0,
  );
  const types =
    fusion.head_type_1 && fusion.body_type_1
      ? getTypes(fusion.head_type_1, fusion.head_type_2, fusion.body_type_1, fusion.body_type_2)
      : [];
  const creators = fusion.creators;

  return (
    <>
      <div className={styles.hero}>
        <div className={styles.spritePanel}>
          <div className={styles.illustration}>
            <Sprite filename={fusion.id} href={null} size={192} type="fusion" alt={name} />
          </div>
          <p className={styles.creatorCredit}>
            {!Array.isArray(creators)
              ? t("Creators unavailable")
              : creators.length === 0
                ? t("No creators listed")
                : t("Art by", { creator: creators.map((creator) => creator.name).join(" & ") })}
          </p>
        </div>
        <div className={styles.information}>
          <span className={styles.fusionId}>
            #{displayPath}
            {fusion.is_removed && ` (${t("Legacy")})`}
          </span>
          <h1>{name}</h1>
          {types.length > 0 && (
            <div className={styles.types}>
              {types.map((type) => (
                <Type type={type} key={type} />
              ))}
            </div>
          )}
          <CaughtStatus
            hasVoted={fusion.has_voted}
            voteType={fusion.vote_type}
            voteCreatedAt={fusion.vote_created_at}
            showDetails
          />
          <section className={styles.voteStatistics} aria-label={t("Vote statistics")}>
            {hasVoteCounts ? (
              <div className={styles.voteCounts}>
                <button
                  type="button"
                  className={`${styles.voteCount} ${styles.voteButton} ${styles.dislikeButton}`}
                  aria-label={t("Downvote")}
                  aria-pressed={fusion.vote_type === 1}
                  disabled={isVoting}
                  onClick={() => fusion.vote_type !== 1 && vote(1)}
                  title={t("Downvote")}
                >
                  <FaTimes className={styles.dislikeIcon} aria-hidden="true" />
                  <span>{t("Dislikes")}</span>
                  <strong>{dislikeCount}</strong>
                </button>
                <button
                  type="button"
                  className={`${styles.voteCount} ${styles.voteButton} ${styles.favoriteButton}`}
                  aria-label={t("Favorite")}
                  aria-pressed={fusion.vote_type === 2}
                  disabled={isVoting}
                  onClick={() => fusion.vote_type !== 2 && vote(2)}
                  title={t("Favorite")}
                >
                  <FaStar className={styles.favoriteIcon} aria-hidden="true" />
                  <span>{t("Favorites")}</span>
                  <strong>{favoriteCount}</strong>
                </button>
                <button
                  type="button"
                  className={`${styles.voteCount} ${styles.voteButton} ${styles.likeButton}`}
                  aria-label={t("Upvote")}
                  aria-pressed={fusion.vote_type === 0}
                  disabled={isVoting}
                  onClick={() => fusion.vote_type !== 0 && vote(0)}
                  title={t("Upvote")}
                >
                  <FaCheck className={styles.likeIcon} aria-hidden="true" />
                  <span>{t("Likes")}</span>
                  <strong>{likeCount}</strong>
                </button>
              </div>
            ) : (
              <p role="alert">{t("Vote statistics unavailable")}</p>
            )}
          </section>
          <div className={styles.actions}>
            <a href={getDaenaLink(displayPath)} target="_blank" rel="noopener noreferrer">
              {t("More information")}
            </a>
          </div>
        </div>
      </div>

      <section className={styles.section} aria-labelledby="parents-heading">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitle}>
            <FaDna aria-hidden="true" />
            <h2 id="parents-heading">{t("Parents")}</h2>
          </div>
        </div>
        {headPokedexId != null && bodyPokedexId != null ? (
          <div className={styles.parents}>
            <div className={styles.parent}>
              <span className={styles.parentName}>{t("Head")}</span>
              <Sprite
                filename={headPokedexId}
                href={null}
                size={96}
                type="pokemon"
                alt={`Pokemon sprite of ${fusion.head_name}`}
                eager
              />
              <strong>{t(fusion.head_name)}</strong>
            </div>
            <FaPlus className={styles.parentPlus} aria-hidden="true" />
            <div className={styles.parent}>
              <span className={styles.parentName}>{t("Body")}</span>
              <Sprite
                filename={bodyPokedexId}
                href={null}
                size={96}
                type="pokemon"
                alt={`Pokemon sprite of ${fusion.body_name}`}
                eager
              />
              <strong>{t(fusion.body_name)}</strong>
            </div>
          </div>
        ) : (
          <p role="alert">{t("Fusion loading error")}</p>
        )}
      </section>

      <section className={styles.section} aria-labelledby="variants-heading">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitle}>
            <FaLayerGroup aria-hidden="true" />
            <h2 id="variants-heading">{t("Variants")}</h2>
          </div>
        </div>
        {variants.length === 0 ? (
          <p className={styles.emptyState}>{t("No other fusion variants")}</p>
        ) : (
          <div className={styles.variantGroups}>
            <VariantGroup title="Current variants" variants={variants.filter((variant) => !variant.is_removed)} />
            <VariantGroup title="Legacy variants" variants={variants.filter((variant) => variant.is_removed)} />
          </div>
        )}
      </section>

      <section className={styles.section} aria-labelledby="references-heading">
        <div className={styles.sectionHeader}>
          <div className={styles.sectionTitle}>
            <FaLink aria-hidden="true" />
            <h2 id="references-heading">{t("References")}</h2>
          </div>
        </div>
        <ul className={styles.references}>
          {fusion.references.map((reference) => (
            <li key={reference.id}>
              <ReferencePreview
                source={reference.source}
                preview={previews?.[reference.id]}
                loading={previewsLoading}
              />
              <div className={styles.referenceName}>
                {reference.source ? (
                  <a href={reference.source} target="_blank" rel="noopener noreferrer">
                    {reference.family_name} - {reference.name}
                  </a>
                ) : (
                  `${reference.family_name} - ${reference.name}`
                )}
              </div>
            </li>
          ))}
          <li>
            <button type="button" className={styles.proposeReference} onClick={() => setModalOpen(true)}>
              <span className={`${styles.referencePreview} ${styles.proposalPreview}`}>
                <FaPlus aria-hidden="true" />
                <span>{t("Propose reference")}</span>
              </span>
            </button>
          </li>
        </ul>
      </section>

      <ReferenceProposalModal
        isVisible={modalOpen}
        onClose={() => setModalOpen(false)}
        fusionId={fusion.id}
        fusionPath={displayPath}
        fusionReferences={fusion.references}
      />
    </>
  );
}

export default function Fusion() {
  const { t } = useTranslation();
  const location = useLocation();
  const { accountId } = useAuthentication();
  const parameters = parseFusionParameters(new URLSearchParams(location.search));
  const { data, isLoading, isError, error } = useQuery(
    ["fusion-detail", accountId, parameters],
    () => getFusionDetail(parameters),
    { enabled: parameters !== null, retry: false },
  );
  let content;
  if (!parameters) {
    content = <p role="alert">{t("Invalid fusion URL")}</p>;
  } else if (isLoading) {
    content = <Loader loading />;
  } else if (isError) {
    content = (
      <p role="alert">
        {t(error.response?.status === 404 ? "Fusion not found" : "Fusion loading error")}
      </p>
    );
  } else if (data) {
    content = <FusionContent key={data.fusion.id} data={data} />;
  }

  return (
    <Page
      name={t("Fusion")}
      description="Explore a Pokémon fusion and its references."
      noindex
      overflow="scroll"
    >
      <div className={styles.container}>{content}</div>
    </Page>
  );
}
