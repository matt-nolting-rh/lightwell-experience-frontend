import { cloneElement, ReactElement, useState } from 'react';

import { LwModal } from 'kit/components/primitives';
import { ContentItem } from 'services/Content/ContentApi';

import { formatRepositoryName } from '../../helpers';
import ConnectRepositoryContent from './ConnectRepositoryContent';

type ConnectRepositoryModalProps = {
  repository: Pick<
    ContentItem,
    'name' | 'published_distribution_url' | 'content_type' | 'uuid' | 'security_level'
  >;
  children: ReactElement<{ onClick?: (event: React.MouseEvent) => void }>;
};

const ConnectRepositoryModal = ({ repository, children }: ConnectRepositoryModalProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const openModal = () => setIsOpen(true);
  const closeModal = () => setIsOpen(false);

  const trigger = cloneElement(children, {
    onClick: (event: React.MouseEvent) => {
      children.props.onClick?.(event);
      if (!event.defaultPrevented) {
        openModal();
      }
    },
  });

  return (
    <>
      {trigger}
      <LwModal
        variant='large'
        isOpen={isOpen}
        onClose={closeModal}
        ouiaId='lightwell-connect-repository-modal'
        hasHeader={`Connect to ${formatRepositoryName(repository.content_type, repository.security_level, repository.name)}`}
        hasBody={<ConnectRepositoryContent repository={repository} />}
      />
    </>
  );
};

export default ConnectRepositoryModal;
